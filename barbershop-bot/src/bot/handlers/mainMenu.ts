import { Role } from '@prisma/client';
import type { BotContext } from '../types';
import { clientMainMenuKeyboard, startInlineKeyboard } from '../keyboards/client.keyboards';
import { barberMainMenuKeyboard } from '../keyboards/barber.keyboards';
import { adminMainMenuKeyboard } from '../keyboards/admin.keyboards';
import { msg } from '../../constants/messages';
import { getSettings } from '../../services/settings.service';
import { isRegisteredClient } from '../../services/user.service';

/**
 * The single source of truth for "what do we show at the top level for this user".
 * Used by the /start command, the post-registration handoff, and every scene's
 * escape hatch (see scenes/common/sceneHelpers.ts).
 */
export async function sendMainMenuForRole(ctx: BotContext): Promise<void> {
  const role = ctx.dbUser?.role ?? Role.CLIENT;

  if (role === Role.ADMIN) {
    await ctx.reply(msg.common.mainMenuPrompt, adminMainMenuKeyboard());
    return;
  }

  if (role === Role.BARBER) {
    await ctx.reply(`${msg.common.mainMenuPrompt}\n\n${msg.barber.nluHint}`, barberMainMenuKeyboard());
    return;
  }

  if (isRegisteredClient(ctx.dbUser)) {
    await ctx.reply(msg.common.mainMenuPrompt, clientMainMenuKeyboard());
    return;
  }

  const settings = await getSettings();
  await ctx.reply(msg.client.welcome(settings.shopName), {
    parse_mode: 'HTML',
    ...startInlineKeyboard(),
  });
}
