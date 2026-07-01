import type { Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole } from '../../middlewares/role.middleware';
import { BARBER_MENU } from '../../../constants/buttons';
import { msg } from '../../../constants/messages';
import { listTodayBookingsForBarber, clientNameOf } from '../../../services/booking.service';
import { formatTime, dayBoundsUtc, todayKey } from '../../../utils/datetime';

export function registerTodayHandler(bot: Telegraf<BotContext>): void {
  bot.hears(BARBER_MENU.TODAY, requireRole(Role.BARBER), async (ctx) => {
    if (!ctx.barber) {
      await ctx.reply(msg.common.error);
      return;
    }
    const { start, end } = dayBoundsUtc(todayKey());
    const bookings = await listTodayBookingsForBarber(ctx.barber.id, start, end);
    if (!bookings.length) {
      await ctx.reply(msg.barber.todayEmpty);
      return;
    }
    const lines = bookings.map((b) => msg.barber.bookingLine(formatTime(b.startAt), clientNameOf(b), b.service.name));
    await ctx.reply(`${msg.barber.todayHeader}\n\n${lines.join('\n')}`, { parse_mode: 'HTML' });
  });
}
