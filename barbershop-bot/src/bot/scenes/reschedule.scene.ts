import { Scenes } from 'telegraf';
import type { BotContext } from '../types';
import type { RescheduleDraft } from '../../types';
import { sceneEscapeHatches, showStep, getCallbackData } from './common/sceneHelpers';
import { backCancelKeyboard, confirmCancelKeyboard } from '../keyboards/common.keyboards';
import { datePickerKeyboard, timeSlotsKeyboard } from '../keyboards/picker.keyboards';
import { CB, parseCB } from '../../constants/callbacks';
import { msg, type BookingSummaryView } from '../../constants/messages';
import { getBookingById, rescheduleBooking } from '../../services/booking.service';
import { getFreeSlots } from '../../services/schedule.service';
import { notifyRescheduledBooking } from '../../services/notification.service';
import { SlotTakenError, SlotUnavailableError } from '../../utils/errors';
import { formatDateHuman, formatDateWithWeekday, formatTime, relativeDayLabel, shopWallTimeToUtc } from '../../utils/datetime';
import { minutesToHHMM } from '../../utils/format';
import { env } from '../../config/env';

async function renderDate(ctx: BotContext, draft: RescheduleDraft) {
  await showStep(ctx, draft, msg.client.rescheduleChooseDate, datePickerKeyboard(env.BOOKING_MAX_DAYS_AHEAD, false));
}

async function renderTime(ctx: BotContext, draft: RescheduleDraft, header?: string) {
  const booking = await getBookingById(draft.bookingId);
  if (!booking) {
    await showStep(ctx, draft, msg.common.error, backCancelKeyboard(false));
    return;
  }
  const slots = await getFreeSlots(booking.barberId, draft.dateKey!, booking.service.durationMin);
  const baseText = slots.length ? msg.client.rescheduleChooseTime(relativeDayLabel(draft.dateKey!)) : msg.client.noSlots;
  const text = header ? `${header}\n\n${baseText}` : baseText;
  if (!slots.length) {
    await showStep(ctx, draft, text, backCancelKeyboard(true));
    return;
  }
  await showStep(ctx, draft, text, timeSlotsKeyboard(slots, true));
}

async function renderConfirm(ctx: BotContext, draft: RescheduleDraft) {
  const booking = await getBookingById(draft.bookingId);
  if (!booking) {
    await showStep(ctx, draft, msg.common.error, backCancelKeyboard(true));
    return;
  }
  const startAt = shopWallTimeToUtc(draft.dateKey!, draft.slotMinutes!);
  const view: BookingSummaryView = {
    serviceName: booking.service.name,
    barberName: booking.barber.displayName,
    dateLabel: formatDateWithWeekday(startAt),
    timeLabel: minutesToHHMM(draft.slotMinutes!),
    price: booking.priceSnapshot,
  };
  await showStep(ctx, draft, msg.client.confirmBooking(view), confirmCancelKeyboard());
}

export const rescheduleScene = new Scenes.WizardScene<BotContext>(
  'reschedule',

  async (ctx) => {
    const init = (ctx.wizard.state ?? {}) as { bookingId?: string };
    if (!init.bookingId) {
      await ctx.reply(msg.common.error);
      await ctx.scene.leave();
      return;
    }
    const draft: RescheduleDraft = { stage: 'DATE', bookingId: init.bookingId };
    ctx.scene.session.rescheduleDraft = draft;
    ctx.wizard.next();
    await renderDate(ctx, draft);
  },

  async (ctx) => {
    const draft = ctx.scene.session.rescheduleDraft;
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
      if (draft.stage === 'TIME') {
        draft.stage = 'DATE';
        await renderDate(ctx, draft);
        return;
      }
      if (draft.stage === 'CONFIRM') {
        draft.stage = 'TIME';
        await renderTime(ctx, draft);
        return;
      }
      await ctx.editMessageText(msg.common.cancelled);
      await ctx.scene.leave();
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
      const oldBooking = await getBookingById(draft.bookingId);
      if (!oldBooking) {
        await ctx.editMessageText(msg.common.error);
        await ctx.scene.leave();
        return;
      }
      const oldStartAt = oldBooking.startAt;
      const newStartAt = shopWallTimeToUtc(draft.dateKey!, draft.slotMinutes!);
      const newEndAt = new Date(newStartAt.getTime() + oldBooking.service.durationMin * 60_000);
      try {
        const updated = await rescheduleBooking(draft.bookingId, newStartAt, newEndAt);
        const view: BookingSummaryView = {
          serviceName: updated.service.name,
          barberName: updated.barber.displayName,
          dateLabel: formatDateHuman(newStartAt),
          timeLabel: formatTime(newStartAt),
          price: updated.priceSnapshot,
        };
        await ctx.editMessageText(msg.client.rescheduleDone(view), { parse_mode: 'HTML' });
        await notifyRescheduledBooking(updated, oldStartAt);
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

rescheduleScene.use(sceneEscapeHatches());
