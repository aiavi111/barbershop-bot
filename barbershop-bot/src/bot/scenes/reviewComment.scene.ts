import { Scenes } from 'telegraf';
import type { BotContext } from '../types';
import { sceneEscapeHatches, getMessageText, getCallbackData } from './common/sceneHelpers';
import { skipKeyboard } from '../keyboards/common.keyboards';
import { CB } from '../../constants/callbacks';
import { msg } from '../../constants/messages';
import { createReview } from '../../services/review.service';

/** Tiny 1-question follow-up after a star rating: optional free-text comment. */
export const reviewCommentScene = new Scenes.WizardScene<BotContext>(
  'reviewComment',

  async (ctx) => {
    const init = (ctx.wizard.state ?? {}) as { bookingId?: string; rating?: number };
    if (!init.bookingId || !init.rating || !ctx.dbUser) {
      await ctx.scene.leave();
      return;
    }
    ctx.scene.session.reviewDraft = { bookingId: init.bookingId, rating: init.rating };
    await ctx.reply(msg.client.reviewAskComment, skipKeyboard(CB.REVIEW_SKIP_COMMENT));
    ctx.wizard.next();
  },

  async (ctx) => {
    const draft = ctx.scene.session.reviewDraft;
    if (!draft || !ctx.dbUser) {
      await ctx.scene.leave();
      return;
    }

    const data = getCallbackData(ctx);
    if (data === CB.REVIEW_SKIP_COMMENT) {
      await ctx.answerCbQuery();
      await createReview(draft.bookingId, ctx.dbUser.id, draft.rating);
      await ctx.editMessageText(msg.client.reviewThanks);
      await ctx.scene.leave();
      return;
    }

    const text = getMessageText(ctx);
    if (!text) return;
    await createReview(draft.bookingId, ctx.dbUser.id, draft.rating, text);
    await ctx.reply(msg.client.reviewThanks);
    await ctx.scene.leave();
  },
);

reviewCommentScene.use(sceneEscapeHatches());
