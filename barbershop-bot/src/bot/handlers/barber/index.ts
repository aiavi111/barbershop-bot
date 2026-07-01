import type { Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole } from '../../middlewares/role.middleware';
import { BARBER_MENU } from '../../../constants/buttons';
import { registerTodayHandler } from './today.handler';
import { registerScheduleHandler } from './schedule.handler';
import { registerFreeTimeHandler } from './freeTime.handler';
import { registerNluTimeOffHandler } from './nluTimeOff.handler';

export function registerBarberHandlers(bot: Telegraf<BotContext>): void {
  // Exact-match menu buttons first ...
  registerTodayHandler(bot);
  registerScheduleHandler(bot);
  registerFreeTimeHandler(bot);

  bot.hears(BARBER_MENU.CLOSE_TIME, requireRole(Role.BARBER), async (ctx) => {
    await ctx.scene.enter('closeTime');
  });

  bot.hears(BARBER_MENU.VACATION, requireRole(Role.BARBER), async (ctx) => {
    await ctx.scene.enter('vacation');
  });

  // ... the free-text NLU interpreter must come LAST so it only sees text that didn't
  // match one of the exact menu buttons above.
  registerNluTimeOffHandler(bot);
}
