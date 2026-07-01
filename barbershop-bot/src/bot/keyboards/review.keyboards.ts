import { Markup } from 'telegraf';
import { CB, buildCB } from '../../constants/callbacks';

export function reviewRatingKeyboard(bookingId: string) {
  const stars = [1, 2, 3, 4, 5].map((n) => Markup.button.callback('⭐'.repeat(n), buildCB(CB.REVIEW_RATE, bookingId, n)));
  return Markup.inlineKeyboard([stars]);
}
