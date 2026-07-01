import type { Telegraf } from 'telegraf';
import { Role, BlockType } from '@prisma/client';
import type { BotContext } from '../../types';
import { msg } from '../../../constants/messages';
import { parseRuTimeOffMessage } from '../../../nlp/ruTimeOffParser';
import { shopNow } from '../../../utils/datetime';

/**
 * Catch-all for free text from a barber that isn't a recognized menu button and isn't
 * being consumed by an active scene (scenes always intercept before this ever runs —
 * see bot/scenes/common/sceneHelpers.ts). Must be registered LAST among the barber's
 * `hears()` handlers so exact menu-button taps are handled by their own handlers first.
 */
export function registerNluTimeOffHandler(bot: Telegraf<BotContext>): void {
  bot.on('text', async (ctx, next) => {
    if (ctx.dbUser?.role !== Role.BARBER || !ctx.barber) {
      return next();
    }

    const text = ctx.message.text;
    const parsed = parseRuTimeOffMessage(text, shopNow());
    if (!parsed) {
      await ctx.reply(msg.barber.nluNotRecognized);
      return;
    }

    await ctx.scene.enter('nluConfirm', {
      startAt: parsed.startAt.toISOString(),
      endAt: parsed.endAt.toISOString(),
      blockType: parsed.kind === 'VACATION' ? BlockType.VACATION : BlockType.MANUAL,
      label: parsed.label,
    });
  });
}
