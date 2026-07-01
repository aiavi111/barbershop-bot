import type { Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole } from '../../middlewares/role.middleware';
import { ADMIN_MENU } from '../../../constants/buttons';
import { registerDeleteBookingHandlers } from './deleteBooking.handler';
import { registerBarbersHandlers } from './barbers.handler';
import { registerServicesHandlers } from './services.handler';
import { registerSettingsHandlers } from './settings.handler';

export function registerAdminHandlers(bot: Telegraf<BotContext>): void {
  bot.hears(ADMIN_MENU.ADD_BOOKING, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.scene.enter('adminAddBooking');
  });

  registerDeleteBookingHandlers(bot);
  registerBarbersHandlers(bot);
  registerServicesHandlers(bot);
  registerSettingsHandlers(bot);
}
