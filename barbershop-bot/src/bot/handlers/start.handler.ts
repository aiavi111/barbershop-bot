import type { Telegraf } from 'telegraf';
import type { BotContext } from '../types';
import { sendMainMenuForRole } from './mainMenu';

export function registerStartHandler(bot: Telegraf<BotContext>): void {
  bot.start(async (ctx) => {
    if (ctx.scene?.current) await ctx.scene.leave();
    await sendMainMenuForRole(ctx);
  });

  bot.action('reg:start', async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.scene.enter('registration');
  });
}
