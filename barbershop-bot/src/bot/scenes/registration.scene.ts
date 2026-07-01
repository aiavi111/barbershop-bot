import { Scenes } from 'telegraf';
import type { BotContext } from '../types';
import { sceneEscapeHatches, getMessageText } from './common/sceneHelpers';
import { msg } from '../../constants/messages';
import { requestContactKeyboard } from '../keyboards/client.keyboards';
import { registerClient } from '../../services/user.service';
import { sendMainMenuForRole } from '../handlers/mainMenu';

async function finishRegistration(ctx: BotContext, phone: string, firstName: string, lastName?: string | null) {
  const user = await registerClient({
    telegramId: BigInt(ctx.from!.id),
    username: ctx.from!.username ?? null,
    firstName,
    lastName: lastName ?? null,
    phone,
  });
  ctx.dbUser = user;
  await ctx.reply(msg.client.registrationDone(firstName));
  await sendMainMenuForRole(ctx);
  await ctx.scene.leave();
}

export const registrationScene = new Scenes.WizardScene<BotContext>(
  'registration',

  // Step 0: entered right when "🚀 Начать" is tapped.
  async (ctx) => {
    await ctx.reply(msg.client.askContact, requestContactKeyboard());
    return ctx.wizard.next();
  },

  // Step 1: expect a shared contact.
  async (ctx) => {
    const message = ctx.message;
    const contact = message && 'contact' in message ? message.contact : undefined;
    if (!contact) {
      await ctx.reply(msg.client.contactRequired, requestContactKeyboard());
      return;
    }
    if (contact.user_id !== undefined && ctx.from !== undefined && contact.user_id !== ctx.from.id) {
      await ctx.reply(msg.client.contactRequired, requestContactKeyboard());
      return;
    }

    const firstName = contact.first_name || ctx.from?.first_name || '';
    if (!firstName.trim()) {
      ctx.scene.session.registrationDraft = { phone: contact.phone_number };
      await ctx.reply(msg.client.askName);
      return ctx.wizard.next();
    }

    return finishRegistration(ctx, contact.phone_number, firstName, contact.last_name ?? ctx.from?.last_name);
  },

  // Step 2 (rare): Telegram gave us no name at all — ask for it directly.
  async (ctx) => {
    const text = getMessageText(ctx)?.trim();
    if (!text) {
      await ctx.reply(msg.client.askName);
      return;
    }
    const phone = ctx.scene.session.registrationDraft?.phone ?? '';
    return finishRegistration(ctx, phone, text);
  },
);

registrationScene.use(sceneEscapeHatches());
