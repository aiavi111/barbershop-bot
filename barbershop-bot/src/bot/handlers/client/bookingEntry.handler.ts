import type { Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole, requireRegisteredClient } from '../../middlewares/role.middleware';
import { CLIENT_MENU } from '../../../constants/buttons';

export function registerBookingEntryHandler(bot: Telegraf<BotContext>): void {
  bot.hears(CLIENT_MENU.BOOK, requireRole(Role.CLIENT), requireRegisteredClient(), async (ctx) => {
    await ctx.scene.enter('booking', { entryPoint: 'NORMAL' });
  });
}
