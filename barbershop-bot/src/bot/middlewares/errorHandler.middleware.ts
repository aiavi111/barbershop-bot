import type { BotContext } from '../types';
import { logger } from '../../utils/logger';
import { msg } from '../../constants/messages';

/**
 * Shared "something broke" handler used both as Telegraf's global bot.catch() and from
 * targeted try/catch blocks in scenes for errors that aren't specifically handled
 * (like SlotTakenError, which gets its own friendly message).
 */
export async function handleUnexpectedError(err: unknown, ctx: BotContext): Promise<void> {
  logger.error({ err, updateType: ctx.updateType }, 'Unhandled error while processing update');

  try {
    await ctx.reply(msg.common.error);
  } catch (replyErr) {
    logger.warn({ replyErr }, 'Failed to notify user about an error (they may have blocked the bot)');
  }

  try {
    if (ctx.scene?.current) {
      await ctx.scene.leave();
    }
  } catch {
    /* best effort */
  }
}
