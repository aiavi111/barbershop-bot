import { Markup } from 'telegraf';
import type { BotContext } from '../../types';
import { CLIENT_MENU, BARBER_MENU, ADMIN_MENU } from '../../../constants/buttons';
import { msg } from '../../../constants/messages';
import { sendMainMenuForRole } from '../../handlers/mainMenu';

const ALL_MENU_LABELS = new Set<string>([
  ...Object.values(CLIENT_MENU),
  ...Object.values(BARBER_MENU),
  ...Object.values(ADMIN_MENU),
]);

/**
 * Install as the FIRST `.use()` on every scene. Telegraf's wizard machinery has no
 * built-in "escape the scene and let a sibling handler process this same update"
 * path (the step-dispatch safety net swallows the update once the scene session is
 * reset), so instead of relying on next()-chaining we handle the escape fully here:
 * leave the scene and respond directly, rather than trying to fall through.
 */
export function sceneEscapeHatches() {
  return async (ctx: BotContext, next: () => Promise<void>): Promise<void> => {
    const text = ctx.message && 'text' in ctx.message ? ctx.message.text : undefined;

    if (text === '/start') {
      await ctx.scene.leave();
      await sendMainMenuForRole(ctx);
      return;
    }

    if (text && ALL_MENU_LABELS.has(text)) {
      await ctx.scene.leave();
      await ctx.reply(msg.common.cancelled);
      return;
    }

    return next();
  };
}

export interface HasWizardMessage {
  wizardMessageId?: number;
}

type InlineKeyboard = ReturnType<typeof Markup.inlineKeyboard>;

/**
 * Renders (or updates in place) the single editable message a wizard step shows,
 * so a multi-step flow doesn't spam the chat with a new message per step — per the
 * spec's requirement to lean on editMessageText/editReplyMarkup wherever possible.
 */
export async function showStep<T extends HasWizardMessage>(
  ctx: BotContext,
  draft: T,
  text: string,
  keyboard: InlineKeyboard,
): Promise<void> {
  if (ctx.callbackQuery) {
    try {
      await ctx.answerCbQuery();
    } catch {
      /* ignore — query may already be too old */
    }
  }

  const extra = { parse_mode: 'HTML' as const, ...keyboard };

  if (draft.wizardMessageId && ctx.chat) {
    try {
      await ctx.telegram.editMessageText(ctx.chat.id, draft.wizardMessageId, undefined, text, extra);
      return;
    } catch {
      // Original message may be gone/too old to edit — fall back to sending a new one.
    }
  }

  const sent = await ctx.reply(text, extra);
  draft.wizardMessageId = sent.message_id;
}

/** Extracts callback_data from the current update, if this update is a callback query. */
export function getCallbackData(ctx: BotContext): string | undefined {
  return ctx.callbackQuery && 'data' in ctx.callbackQuery ? ctx.callbackQuery.data : undefined;
}

/** Extracts plain text from the current update, if this update is a text message. */
export function getMessageText(ctx: BotContext): string | undefined {
  return ctx.message && 'text' in ctx.message ? ctx.message.text : undefined;
}
