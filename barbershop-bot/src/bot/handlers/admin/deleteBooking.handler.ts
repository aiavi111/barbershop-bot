import { Markup, type Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole } from '../../middlewares/role.middleware';
import { ADMIN_MENU } from '../../../constants/buttons';
import { CB, buildCB } from '../../../constants/callbacks';
import { yesNoKeyboard } from '../../keyboards/common.keyboards';
import { msg, type BookingSummaryView } from '../../../constants/messages';
import {
  listAllUpcomingBookings,
  getBookingById,
  cancelBooking,
  clientNameOf,
  type FullBooking,
} from '../../../services/booking.service';
import { notifyCancelledBooking } from '../../../services/notification.service';
import { formatDateWithWeekday, formatTime } from '../../../utils/datetime';

const BACK_TO_LIST = 'adl_back';

function toSummaryView(b: FullBooking): BookingSummaryView {
  return {
    serviceName: b.service.name,
    barberName: b.barber.displayName,
    dateLabel: formatDateWithWeekday(b.startAt),
    timeLabel: formatTime(b.startAt),
    price: b.priceSnapshot,
  };
}

async function renderList(ctx: BotContext, edit: boolean): Promise<void> {
  const bookings = await listAllUpcomingBookings();

  if (!bookings.length) {
    if (edit) {
      try {
        await ctx.editMessageText(msg.admin.deleteBookingEmpty);
        return;
      } catch {
        /* fall through */
      }
    }
    await ctx.reply(msg.admin.deleteBookingEmpty);
    return;
  }

  const rows = bookings.map((b) => [
    Markup.button.callback(
      `${formatDateWithWeekday(b.startAt)} ${formatTime(b.startAt)} — ${b.barber.displayName} (${clientNameOf(b)})`,
      buildCB(CB.ADMIN_DEL_LIST, b.id),
    ),
  ]);
  const keyboard = Markup.inlineKeyboard(rows);

  if (edit) {
    try {
      await ctx.editMessageText(msg.admin.deleteBookingHeader, keyboard);
      return;
    } catch {
      /* fall through */
    }
  }
  await ctx.reply(msg.admin.deleteBookingHeader, keyboard);
}

export function registerDeleteBookingHandlers(bot: Telegraf<BotContext>): void {
  bot.hears(ADMIN_MENU.DELETE_BOOKING, requireRole(Role.ADMIN), async (ctx) => {
    await renderList(ctx, false);
  });

  bot.action(/^adl:(.+)$/, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    const bookingId = ctx.match[1];
    const booking = await getBookingById(bookingId);
    if (!booking) {
      await ctx.editMessageText(msg.common.error);
      return;
    }
    const view = toSummaryView(booking);
    const text = `${msg.client.bookingCard({ ...view, dateWithWeekday: view.dateLabel })}\n👤 ${clientNameOf(booking)}\n\n${msg.admin.deleteBookingConfirm}`;
    await ctx.editMessageText(text, {
      parse_mode: 'HTML',
      ...yesNoKeyboard(buildCB(CB.ADMIN_DEL_CONFIRM, bookingId), BACK_TO_LIST),
    });
  });

  bot.action(BACK_TO_LIST, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await renderList(ctx, true);
  });

  bot.action(/^adc:(.+)$/, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    const bookingId = ctx.match[1];
    const booking = await getBookingById(bookingId);
    if (!booking) {
      await ctx.editMessageText(msg.common.error);
      return;
    }
    const cancelled = await cancelBooking(bookingId, 'Удалено администратором');
    await ctx.editMessageText(msg.admin.deleteBookingDone);
    await notifyCancelledBooking(cancelled, true);
  });
}
