import { Markup, type Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole } from '../../middlewares/role.middleware';
import { ADMIN_MENU } from '../../../constants/buttons';
import { CB } from '../../../constants/callbacks';
import { msg } from '../../../constants/messages';
import { setGroupChatId } from '../../../services/settings.service';

export function registerSettingsHandlers(bot: Telegraf<BotContext>): void {
  bot.hears(ADMIN_MENU.SETTINGS, requireRole(Role.ADMIN), async (ctx) => {
    const keyboard = Markup.inlineKeyboard([
      [Markup.button.callback(msg.admin.settingsEditContacts, CB.ADMIN_SETTINGS_EDIT_CONTACTS)],
    ]);
    await ctx.reply(`${msg.admin.settingsHeader}\n\n${msg.admin.settingsGroupBindHint}`, keyboard);
  });

  bot.action(CB.ADMIN_SETTINGS_EDIT_CONTACTS, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.scene.enter('textPrompt', { intent: 'CONTACTS', promptText: msg.admin.settingsAskContacts });
  });

  // Run inside the staff group itself (not a DM) by an admin, to bind that chat for notifications.
  bot.command('bindgroup', async (ctx) => {
    if (ctx.chat.type === 'private') return;
    if (ctx.dbUser?.role !== Role.ADMIN) {
      await ctx.reply(msg.admin.settingsNotAdminInGroup);
      return;
    }
    await setGroupChatId(BigInt(ctx.chat.id));
    const title = 'title' in ctx.chat ? ctx.chat.title : 'группа';
    await ctx.reply(msg.admin.settingsGroupBound(title));
  });
}
