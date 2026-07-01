import type { Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole, requireRegisteredClient } from '../../middlewares/role.middleware';
import { CLIENT_MENU } from '../../../constants/buttons';
import { msg } from '../../../constants/messages';
import { getSettings } from '../../../services/settings.service';

export function registerContactsHandler(bot: Telegraf<BotContext>): void {
  bot.hears(CLIENT_MENU.CONTACTS, requireRole(Role.CLIENT), requireRegisteredClient(), async (ctx) => {
    const settings = await getSettings();
    const parts: string[] = [];
    if (settings.address) parts.push(`📍 ${settings.address}`);
    if (settings.contactPhone) parts.push(`📞 ${settings.contactPhone}`);
    if (settings.contactInfo) parts.push(settings.contactInfo);
    const text = parts.length ? parts.join('\n') : msg.client.contactsFallback;
    await ctx.reply(text);
  });
}
