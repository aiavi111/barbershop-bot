import { Markup, Scenes } from 'telegraf';
import { CreatedBy } from '@prisma/client';
import type { BotContext } from '../types';
import type { AdminAddBookingDraft } from '../../types';
import { sceneEscapeHatches, showStep, getCallbackData, getMessageText } from './common/sceneHelpers';
import { backCancelKeyboard, backCancelRow, confirmCancelKeyboard, skipKeyboard } from '../keyboards/common.keyboards';
import { datePickerKeyboard, timeSlotsKeyboard } from '../keyboards/picker.keyboards';
import { CB, buildCB, parseCB } from '../../constants/callbacks';
import { msg, type BookingSummaryView } from '../../constants/messages';
import { listActiveBarbers, getBarberById } from '../../services/barber.service';
import { listServicesForBarber, getServiceById } from '../../services/catalog.service';
import { getFreeSlots } from '../../services/schedule.service';
import { createBooking } from '../../services/booking.service';
import { notifyNewBooking } from '../../services/notification.service';
import { SlotTakenError, SlotUnavailableError } from '../../utils/errors';
import { formatPrice, minutesToHHMM, escapeHtml } from '../../utils/format';
import { formatDateHuman, formatDateWithWeekday, formatTime, relativeDayLabel, shopWallTimeToUtc } from '../../utils/datetime';
import { env } from '../../config/env';

const SKIP_PHONE = 'aab_skip_phone';

async function renderBarber(ctx: BotContext, draft: AdminAddBookingDraft) {
  const barbers = await listActiveBarbers();
  if (!barbers.length) {
    await showStep(ctx, draft, msg.client.noBarbers, backCancelKeyboard(false));
    return;
  }
  const rows = barbers.map((b) => [Markup.button.callback(b.displayName, buildCB(CB.BARBER, b.id))]);
  rows.push(backCancelRow(false));
  await showStep(ctx, draft, msg.admin.addBookingChooseBarber, Markup.inlineKeyboard(rows));
}

async function renderService(ctx: BotContext, draft: AdminAddBookingDraft) {
  const services = await listServicesForBarber(draft.barberId!);
  if (!services.length) {
    await showStep(ctx, draft, msg.client.noServices, backCancelKeyboard(true));
    return;
  }
  const rows = services.map((s) => [Markup.button.callback(`${s.name} — ${formatPrice(s.price)}`, buildCB(CB.SERVICE, s.id))]);
  rows.push(backCancelRow(true));
  await showStep(ctx, draft, msg.admin.addBookingChooseService, Markup.inlineKeyboard(rows));
}

async function renderName(ctx: BotContext, draft: AdminAddBookingDraft) {
  await showStep(ctx, draft, msg.admin.addBookingAskName, backCancelKeyboard(true));
}

async function renderPhone(ctx: BotContext, draft: AdminAddBookingDraft) {
  await showStep(ctx, draft, msg.admin.addBookingAskPhone, skipKeyboard(SKIP_PHONE));
}

async function renderDate(ctx: BotContext, draft: AdminAddBookingDraft) {
  await showStep(ctx, draft, msg.admin.addBookingChooseDate, datePickerKeyboard(env.BOOKING_MAX_DAYS_AHEAD, true));
}

async function renderTime(ctx: BotContext, draft: AdminAddBookingDraft, header?: string) {
  const service = await getServiceById(draft.serviceId!);
  const slots = service ? await getFreeSlots(draft.barberId!, draft.dateKey!, service.durationMin) : [];
  const base = slots.length ? msg.admin.addBookingChooseTime(relativeDayLabel(draft.dateKey!)) : msg.client.noSlots;
  const text = header ? `${header}\n\n${base}` : base;
  if (!slots.length) {
    await showStep(ctx, draft, text, backCancelKeyboard(true));
    return;
  }
  await showStep(ctx, draft, text, timeSlotsKeyboard(slots, true));
}

async function renderConfirm(ctx: BotContext, draft: AdminAddBookingDraft) {
  const [service, barber] = await Promise.all([getServiceById(draft.serviceId!), getBarberById(draft.barberId!)]);
  if (!service || !barber) {
    await showStep(ctx, draft, msg.common.error, backCancelKeyboard(true));
    return;
  }
  const startAt = shopWallTimeToUtc(draft.dateKey!, draft.slotMinutes!);
  const view: BookingSummaryView & { clientName: string } = {
    clientName: draft.clientName!,
    serviceName: service.name,
    barberName: barber.displayName,
    dateLabel: formatDateWithWeekday(startAt),
    timeLabel: minutesToHHMM(draft.slotMinutes!),
    price: service.price,
  };
  await showStep(ctx, draft, msg.admin.addBookingConfirm(view), confirmCancelKeyboard());
}

export const adminAddBookingScene = new Scenes.WizardScene<BotContext>(
  'adminAddBooking',

  async (ctx) => {
    const draft: AdminAddBookingDraft = { stage: 'BARBER' };
    ctx.scene.session.adminAddBookingDraft = draft;
    ctx.wizard.next();
    await renderBarber(ctx, draft);
  },

  async (ctx) => {
    const draft = ctx.scene.session.adminAddBookingDraft;
    if (!draft) {
      await ctx.scene.leave();
      return;
    }

    const data = getCallbackData(ctx);

    if (data === CB.CANCEL) {
      await ctx.answerCbQuery();
      await ctx.editMessageText(msg.common.cancelled);
      await ctx.scene.leave();
      return;
    }

    if (data === CB.BACK) {
      await ctx.answerCbQuery();
      switch (draft.stage) {
        case 'SERVICE':
          draft.stage = 'BARBER';
          await renderBarber(ctx, draft);
          return;
        case 'NAME':
          draft.stage = 'SERVICE';
          await renderService(ctx, draft);
          return;
        case 'PHONE':
          draft.stage = 'NAME';
          await renderName(ctx, draft);
          return;
        case 'DATE':
          draft.stage = 'PHONE';
          await renderPhone(ctx, draft);
          return;
        case 'TIME':
          draft.stage = 'DATE';
          await renderDate(ctx, draft);
          return;
        case 'CONFIRM':
          draft.stage = 'TIME';
          await renderTime(ctx, draft);
          return;
        default:
          await ctx.editMessageText(msg.common.cancelled);
          await ctx.scene.leave();
          return;
      }
    }

    if (draft.stage === 'BARBER') {
      if (!data) return;
      const [prefix, id] = parseCB(data);
      if (prefix !== CB.BARBER || !id) return;
      draft.barberId = id;
      draft.stage = 'SERVICE';
      await renderService(ctx, draft);
      return;
    }

    if (draft.stage === 'SERVICE') {
      if (!data) return;
      const [prefix, id] = parseCB(data);
      if (prefix !== CB.SERVICE || !id) return;
      draft.serviceId = id;
      draft.stage = 'NAME';
      await renderName(ctx, draft);
      return;
    }

    if (draft.stage === 'NAME') {
      const text = getMessageText(ctx)?.trim();
      if (!text) return;
      draft.clientName = escapeHtml(text);
      draft.stage = 'PHONE';
      await renderPhone(ctx, draft);
      return;
    }

    if (draft.stage === 'PHONE') {
      if (data === SKIP_PHONE) {
        await ctx.answerCbQuery();
        draft.stage = 'DATE';
        await renderDate(ctx, draft);
        return;
      }
      const text = getMessageText(ctx)?.trim();
      if (!text) return;
      draft.clientPhone = text;
      draft.stage = 'DATE';
      await renderDate(ctx, draft);
      return;
    }

    if (draft.stage === 'DATE') {
      if (!data) return;
      const [prefix, dateKey] = parseCB(data);
      if (prefix !== CB.DATE || !dateKey) return;
      draft.dateKey = dateKey;
      draft.stage = 'TIME';
      await renderTime(ctx, draft);
      return;
    }

    if (draft.stage === 'TIME') {
      if (!data) return;
      const [prefix, minutesStr] = parseCB(data);
      if (prefix !== CB.TIME || minutesStr === undefined) return;
      draft.slotMinutes = Number(minutesStr);
      draft.stage = 'CONFIRM';
      await renderConfirm(ctx, draft);
      return;
    }

    if (draft.stage === 'CONFIRM') {
      if (data !== CB.CONFIRM) return;
      await ctx.answerCbQuery();

      const service = await getServiceById(draft.serviceId!);
      const barber = await getBarberById(draft.barberId!);
      if (!service || !barber) {
        await ctx.editMessageText(msg.common.error);
        await ctx.scene.leave();
        return;
      }

      const startAt = shopWallTimeToUtc(draft.dateKey!, draft.slotMinutes!);
      const endAt = new Date(startAt.getTime() + service.durationMin * 60_000);

      try {
        const booking = await createBooking({
          clientNameManual: draft.clientName!,
          clientPhoneManual: draft.clientPhone,
          barberId: draft.barberId!,
          serviceId: draft.serviceId!,
          startAt,
          endAt,
          price: service.price,
          createdBy: CreatedBy.ADMIN,
        });
        const view: BookingSummaryView = {
          serviceName: service.name,
          barberName: barber.displayName,
          dateLabel: formatDateHuman(startAt),
          timeLabel: formatTime(startAt),
          price: service.price,
        };
        await ctx.editMessageText(`${msg.admin.addBookingDone}\n\n${msg.client.bookingSuccess(view)}`, { parse_mode: 'HTML' });
        await notifyNewBooking(booking);
        await ctx.scene.leave();
      } catch (err) {
        if (err instanceof SlotTakenError || err instanceof SlotUnavailableError) {
          draft.stage = 'TIME';
          await renderTime(ctx, draft, msg.common.slotTaken);
          return;
        }
        throw err;
      }
    }
  },
);

adminAddBookingScene.use(sceneEscapeHatches());
