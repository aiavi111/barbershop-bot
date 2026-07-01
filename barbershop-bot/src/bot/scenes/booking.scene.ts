import { Markup, Scenes } from 'telegraf';
import { CreatedBy } from '@prisma/client';
import type { BotContext } from '../types';
import type { BookingDraft, BookingEntryPoint } from '../../types';
import { sceneEscapeHatches, showStep, getCallbackData } from './common/sceneHelpers';
import { backCancelKeyboard, backCancelRow, confirmCancelKeyboard } from '../keyboards/common.keyboards';
import { datePickerKeyboard, timeSlotsKeyboard } from '../keyboards/picker.keyboards';
import { CB, buildCB, parseCB } from '../../constants/callbacks';
import { msg, type BookingSummaryView } from '../../constants/messages';
import { listActiveServices, listServicesForBarber, getServiceById } from '../../services/catalog.service';
import { listActiveBarbers, listBarbersForService, getBarberById } from '../../services/barber.service';
import { getFreeSlots } from '../../services/schedule.service';
import { createBooking } from '../../services/booking.service';
import { notifyNewBooking } from '../../services/notification.service';
import { SlotTakenError, SlotUnavailableError } from '../../utils/errors';
import { formatPrice } from '../../utils/format';
import { formatDateHuman, formatDateWithWeekday, formatTime, relativeDayLabel, shopWallTimeToUtc } from '../../utils/datetime';
import { minutesToHHMM } from '../../utils/format';
import { env } from '../../config/env';

// ---------- render helpers (one per stage) ----------

async function renderService(ctx: BotContext, draft: BookingDraft, includeBack: boolean) {
  const services = draft.barberId ? await listServicesForBarber(draft.barberId) : await listActiveServices();
  if (!services.length) {
    await showStep(ctx, draft, msg.client.noServices, backCancelKeyboard(includeBack));
    return;
  }
  const rows = services.map((s) => [Markup.button.callback(`${s.name} — ${formatPrice(s.price)}`, buildCB(CB.SERVICE, s.id))]);
  rows.push(backCancelRow(includeBack));
  await showStep(ctx, draft, msg.client.chooseService, Markup.inlineKeyboard(rows));
}

async function renderBarber(ctx: BotContext, draft: BookingDraft, includeBack: boolean) {
  const barbers = draft.serviceId ? await listBarbersForService(draft.serviceId) : await listActiveBarbers();
  if (!barbers.length) {
    await showStep(ctx, draft, msg.client.noBarbers, backCancelKeyboard(includeBack));
    return;
  }
  const rows = barbers.map((b) => [Markup.button.callback(b.displayName, buildCB(CB.BARBER, b.id))]);
  rows.push(backCancelRow(includeBack));
  await showStep(ctx, draft, msg.client.chooseBarber, Markup.inlineKeyboard(rows));
}

async function renderDate(ctx: BotContext, draft: BookingDraft) {
  await showStep(ctx, draft, msg.client.chooseDate, datePickerKeyboard(env.BOOKING_MAX_DAYS_AHEAD, true));
}

async function renderTime(ctx: BotContext, draft: BookingDraft, header?: string) {
  const service = await getServiceById(draft.serviceId!);
  const slots = service ? await getFreeSlots(draft.barberId!, draft.dateKey!, service.durationMin) : [];
  const baseText = slots.length ? msg.client.chooseTime(relativeDayLabel(draft.dateKey!)) : msg.client.noSlots;
  const text = header ? `${header}\n\n${baseText}` : baseText;
  if (!slots.length) {
    await showStep(ctx, draft, text, backCancelKeyboard(true));
    return;
  }
  await showStep(ctx, draft, text, timeSlotsKeyboard(slots, true));
}

async function renderConfirm(ctx: BotContext, draft: BookingDraft) {
  const [service, barber] = await Promise.all([getServiceById(draft.serviceId!), getBarberById(draft.barberId!)]);
  if (!service || !barber) {
    await showStep(ctx, draft, msg.common.error, backCancelKeyboard(true));
    return;
  }
  const startAt = shopWallTimeToUtc(draft.dateKey!, draft.slotMinutes!);
  const view: BookingSummaryView = {
    serviceName: service.name,
    barberName: barber.displayName,
    dateLabel: formatDateWithWeekday(startAt),
    timeLabel: minutesToHHMM(draft.slotMinutes!),
    price: service.price,
  };
  await showStep(ctx, draft, msg.client.confirmBooking(view), confirmCancelKeyboard());
}

// ---------- stage handlers (process input while in that stage) ----------

async function handleServiceStage(ctx: BotContext, draft: BookingDraft) {
  const data = getCallbackData(ctx);
  if (!data) return;
  const [prefix, id] = parseCB(data);
  if (prefix !== CB.SERVICE || !id) return;
  draft.serviceId = id;
  if (draft.entryPoint === 'FROM_BARBER') {
    draft.stage = 'DATE';
    await renderDate(ctx, draft);
  } else {
    draft.stage = 'BARBER';
    await renderBarber(ctx, draft, true);
  }
}

async function handleBarberStage(ctx: BotContext, draft: BookingDraft) {
  const data = getCallbackData(ctx);
  if (!data) return;
  const [prefix, id] = parseCB(data);
  if (prefix !== CB.BARBER || !id) return;
  draft.barberId = id;
  draft.stage = 'DATE';
  await renderDate(ctx, draft);
}

async function handleDateStage(ctx: BotContext, draft: BookingDraft) {
  const data = getCallbackData(ctx);
  if (!data) return;
  const [prefix, dateKey] = parseCB(data);
  if (prefix !== CB.DATE || !dateKey) return;
  draft.dateKey = dateKey;
  draft.stage = 'TIME';
  await renderTime(ctx, draft);
}

async function handleTimeStage(ctx: BotContext, draft: BookingDraft) {
  const data = getCallbackData(ctx);
  if (!data) return;
  const [prefix, minutesStr] = parseCB(data);
  if (prefix !== CB.TIME || minutesStr === undefined) return;
  draft.slotMinutes = Number(minutesStr);
  draft.stage = 'CONFIRM';
  await renderConfirm(ctx, draft);
}

async function handleConfirmStage(ctx: BotContext, draft: BookingDraft) {
  const data = getCallbackData(ctx);
  if (data !== CB.CONFIRM) return;
  await ctx.answerCbQuery();

  if (!ctx.dbUser) {
    await ctx.editMessageText(msg.common.error);
    await ctx.scene.leave();
    return;
  }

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
      clientId: ctx.dbUser.id,
      barberId: draft.barberId!,
      serviceId: draft.serviceId!,
      startAt,
      endAt,
      price: service.price,
      createdBy: CreatedBy.CLIENT,
    });

    const view: BookingSummaryView = {
      serviceName: service.name,
      barberName: barber.displayName,
      dateLabel: formatDateHuman(startAt),
      timeLabel: formatTime(startAt),
      price: service.price,
    };
    await ctx.editMessageText(msg.client.bookingSuccess(view), { parse_mode: 'HTML' });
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

async function handleBack(ctx: BotContext, draft: BookingDraft) {
  await ctx.answerCbQuery();
  switch (draft.stage) {
    case 'BARBER':
      draft.stage = 'SERVICE';
      return renderService(ctx, draft, false);
    case 'DATE':
      if (draft.entryPoint === 'FROM_BARBER') {
        draft.stage = 'SERVICE';
        return renderService(ctx, draft, false);
      }
      draft.stage = 'BARBER';
      return renderBarber(ctx, draft, draft.entryPoint !== 'FROM_SERVICE');
    case 'TIME':
      draft.stage = 'DATE';
      return renderDate(ctx, draft);
    case 'CONFIRM':
      draft.stage = 'TIME';
      return renderTime(ctx, draft);
    default:
      await ctx.editMessageText(msg.common.cancelled);
      return ctx.scene.leave();
  }
}

// ---------- scene wiring ----------

export const bookingScene = new Scenes.WizardScene<BotContext>(
  'booking',

  // Step 0: initialize the draft from whatever ctx.scene.enter('booking', {...}) passed in.
  async (ctx) => {
    const init = (ctx.wizard.state ?? {}) as Partial<BookingDraft> & { entryPoint?: BookingEntryPoint };
    const entryPoint: BookingEntryPoint = init.entryPoint ?? 'NORMAL';
    const draft: BookingDraft = {
      stage: entryPoint === 'FROM_SERVICE' ? 'BARBER' : 'SERVICE',
      entryPoint,
      serviceId: init.serviceId,
      barberId: init.barberId,
    };
    ctx.scene.session.bookingDraft = draft;
    ctx.wizard.next();

    if (draft.stage === 'SERVICE') await renderService(ctx, draft, false);
    else await renderBarber(ctx, draft, false);
  },

  // Step 1: single dispatcher for the rest of the flow (see sceneHelpers.ts for why).
  async (ctx) => {
    const draft = ctx.scene.session.bookingDraft;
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
      await handleBack(ctx, draft);
      return;
    }

    switch (draft.stage) {
      case 'SERVICE':
        await handleServiceStage(ctx, draft);
        break;
      case 'BARBER':
        await handleBarberStage(ctx, draft);
        break;
      case 'DATE':
        await handleDateStage(ctx, draft);
        break;
      case 'TIME':
        await handleTimeStage(ctx, draft);
        break;
      case 'CONFIRM':
        await handleConfirmStage(ctx, draft);
        break;
    }
  },
);

bookingScene.use(sceneEscapeHatches());
