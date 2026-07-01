import type { Telegraf } from 'telegraf';
import type { BotContext } from '../../types';
import { msg } from '../../../constants/messages';
import { getBookingById } from '../../../services/booking.service';
import { hasReview } from '../../../services/review.service';

export function registerReviewHandlers(bot: Telegraf<BotContext>): void {
  bot.action(/^rvr:([^:]+):(\d)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const bookingId = ctx.match[1];
    const rating = Number(ctx.match[2]);

    const booking = await getBookingById(bookingId);
    const existing = booking ? await hasReview(bookingId) : null;
    if (!booking || existing) {
      await ctx.editMessageText(msg.client.reviewThanks);
      return;
    }

    await ctx.editMessageText(`Спасибо! Ваша оценка: ${'⭐'.repeat(rating)}`);
    await ctx.scene.enter('reviewComment', { bookingId, rating });
  });
}
