import type { Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole } from '../../middlewares/role.middleware';
import { BARBER_MENU } from '../../../constants/buttons';
import { msg } from '../../../constants/messages';
import { listUpcomingBookingsForBarber, clientNameOf, type FullBooking } from '../../../services/booking.service';
import { dateKeyFrom, formatDateKeyShort, formatTime } from '../../../utils/datetime';

export function registerScheduleHandler(bot: Telegraf<BotContext>): void {
  bot.hears(BARBER_MENU.SCHEDULE, requireRole(Role.BARBER), async (ctx) => {
    if (!ctx.barber) {
      await ctx.reply(msg.common.error);
      return;
    }
    const bookings = await listUpcomingBookingsForBarber(ctx.barber.id);
    if (!bookings.length) {
      await ctx.reply(msg.barber.scheduleEmpty);
      return;
    }

    const byDay = new Map<string, FullBooking[]>();
    for (const b of bookings) {
      const key = dateKeyFrom(b.startAt);
      const list = byDay.get(key);
      if (list) list.push(b);
      else byDay.set(key, [b]);
    }

    let text = msg.barber.scheduleHeader;
    for (const [dateKey, dayBookings] of byDay) {
      text += msg.barber.scheduleDayLine(formatDateKeyShort(dateKey));
      text += `\n${dayBookings.map((b) => msg.barber.bookingLine(formatTime(b.startAt), clientNameOf(b), b.service.name)).join('\n')}`;
    }
    await ctx.reply(text, { parse_mode: 'HTML' });
  });
}
