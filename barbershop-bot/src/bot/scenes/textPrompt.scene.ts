import { Scenes } from 'telegraf';
import type { BotContext } from '../types';
import type { TextPromptDraft, TextPromptIntent } from '../../types';
import { sceneEscapeHatches, getCallbackData, getMessageText } from './common/sceneHelpers';
import { cancelOnlyKeyboard } from '../keyboards/common.keyboards';
import { CB } from '../../constants/callbacks';
import { msg } from '../../constants/messages';
import { updateBarberDisplayName } from '../../services/barber.service';
import { updateContactInfo } from '../../services/settings.service';

interface TextPromptInit {
  intent: TextPromptIntent;
  barberId?: string;
  promptText: string;
}

/**
 * Generic "ask one question, capture the next text message" scene reused for the
 * handful of simple single-field edits (barber display name, shop contact info)
 * so we don't need a near-identical one-off scene file for each of them.
 */
export const textPromptScene = new Scenes.WizardScene<BotContext>(
  'textPrompt',

  async (ctx) => {
    const init = (ctx.wizard.state ?? {}) as Partial<TextPromptInit>;
    if (!init.intent) {
      await ctx.scene.leave();
      return;
    }
    const draft: TextPromptDraft = { intent: init.intent, barberId: init.barberId };
    ctx.scene.session.textPromptDraft = draft;
    await ctx.reply(init.promptText ?? 'Введите значение:', cancelOnlyKeyboard());
    ctx.wizard.next();
  },

  async (ctx) => {
    const draft = ctx.scene.session.textPromptDraft;
    if (!draft) {
      await ctx.scene.leave();
      return;
    }

    const data = getCallbackData(ctx);
    if (data === CB.CANCEL) {
      await ctx.answerCbQuery();
      await ctx.editMessageText(msg.common.cancelled);
      await ctx.scene.leave();
      return;
    }

    const text = getMessageText(ctx)?.trim();
    if (!text) return;

    switch (draft.intent) {
      case 'BARBER_NAME':
        if (draft.barberId) {
          await updateBarberDisplayName(draft.barberId, text);
          await ctx.reply(msg.admin.barberEditNameDone);
        }
        break;
      case 'CONTACTS':
        await updateContactInfo(text);
        await ctx.reply(msg.admin.settingsContactsSaved);
        break;
    }
    await ctx.scene.leave();
  },
);

textPromptScene.use(sceneEscapeHatches());
