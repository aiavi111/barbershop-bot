import { Markup, type Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole, requireRegisteredClient } from '../../middlewares/role.middleware';
import { CLIENT_MENU } from '../../../constants/buttons';
import { CB, buildCB } from '../../../constants/callbacks';
import { yesNoKeyboard } from '../../keyboards/common.keyboards';
import { msg, type BookingSummaryView } from '../../../constants/messages';
import { listUpcomingBookingsForClient, getBookingById, cancelBooking, type FullBooking } from '../../../services/booking.service';
import { notifyCancelledBooking } from '../../../services/notification.service';
import { formatDateWithWeekday, formatTime } from '../../../utils/datetime';

function toView(b: FullBooking): BookingSummaryView & { dateWithWeekday: string } {
  return {
    serviceName: b.service.name,
    barberName: b.barber.displayName,
    dateLabel: formatDateWithWeekday(b.startAt),
    dateWithWeekday: formatDateWithWeekday(b.startAt),
    timeLabel: formatTime(b.startAt),
    price: b.priceSnapshot,
  };
}

async function renderList(ctx: BotContext, edit: boolean): Promise<void> {
  const bookings = await listUpcomingBookingsForClient(ctx.dbUser!.id);

  if (!bookings.length) {
    if (edit) {
      try {
        await ctx.editMessageText(msg.client.myBookingsEmpty);
        return;
      } catch {
        /* fall through to a fresh message */
      }
    }
    await ctx.reply(msg.client.myBookingsEmpty);
    return;
  }

  const rows = bookings.map((b) => [
    Markup.button.callback(
      `📅 ${formatDateWithWeekday(b.startAt)} 🕒 ${formatTime(b.startAt)} — ${b.barber.displayName}`,
      buildCB(CB.MYBK_VIEW, b.id),
    ),
  ]);
  const keyboard = Markup.inlineKeyboard(rows);

  if (edit) {
    try {
      await ctx.editMessageText(msg.client.myBookingsHeader, keyboard);
      return;
    } catch {
      /* fall through to a fresh message */
    }
  }
  await ctx.reply(msg.client.myBookingsHeader, keyboard);
}

async function renderDetail(ctx: BotContext, bookingId: string): Promise<void> {
  const booking = await getBookingById(bookingId);
  if (!booking || booking.clientId !== ctx.dbUser?.id) {
    await ctx.editMessageText(msg.common.error);
    return;
  }
  const text = msg.client.bookingCard(toView(booking));
  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('🔁 Перенести', buildCB(CB.MYBK_RESCHEDULE, booking.id))],
    [Markup.button.callback('❌ Отменить', buildCB(CB.MYBK_CANCEL, booking.id))],
    [Markup.button.callback('◀️ К списку', 'mbl')],
  ]);
  await ctx.editMessageText(text, { parse_mode: 'HTML', ...keyboard });
}

export function registerMyBookingsHandlers(bot: Telegraf<BotContext>): void {
  bot.hears(CLIENT_MENU.MY_BOOKINGS, requireRole(Role.CLIENT), requireRegisteredClient(), async (ctx) => {
    await renderList(ctx, false);
  });

  bot.action(/^mbv:(.+)$/, requireRole(Role.CLIENT), async (ctx) => {
    await ctx.answerCbQuery();
    await renderDetail(ctx, ctx.match[1]);
  });

  bot.action('mbl', requireRole(Role.CLIENT), async (ctx) => {
    await ctx.answerCbQuery();
    await renderList(ctx, true);
  });

  bot.action(/^mbc:(.+)$/, requireRole(Role.CLIENT), async (ctx) => {
    await ctx.answerCbQuery();
    const bookingId = ctx.match[1];
    await ctx.editMessageText(
      msg.client.cancelConfirm,
      yesNoKeyboard(buildCB(CB.MYBK_CANCEL_YES, bookingId), buildCB(CB.MYBK_VIEW, bookingId)),
    );
  });

  bot.action(/^mbcy:(.+)$/, requireRole(Role.CLIENT), async (ctx) => {
    await ctx.answerCbQuery();
    const bookingId = ctx.match[1];
    const booking = await getBookingById(bookingId);
    if (!booking || booking.clientId !== ctx.dbUser?.id) {
      await ctx.editMessageText(msg.common.error);
      return;
    }
    const cancelled = await cancelBooking(bookingId);
    await ctx.editMessageText(msg.client.cancelDone);
    await notifyCancelledBooking(cancelled, false);
  });

  bot.action(/^mbr:(.+)$/, requireRole(Role.CLIENT), async (ctx) => {
    const bookingId = ctx.match[1];
    const booking = await getBookingById(bookingId);
    if (!booking || booking.clientId !== ctx.dbUser?.id) {
      await ctx.answerCbQuery();
      await ctx.editMessageText(msg.common.error);
      return;
    }
    await ctx.answerCbQuery();
    await ctx.scene.enter('reschedule', { bookingId });
  });
}
