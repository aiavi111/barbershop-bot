import { Scenes } from 'telegraf';
import { BlockType } from '@prisma/client';
import type { BotContext } from '../types';
import { sceneEscapeHatches, getCallbackData } from './common/sceneHelpers';
import { yesNoKeyboard } from '../keyboards/common.keyboards';
import { CB } from '../../constants/callbacks';
import { msg } from '../../constants/messages';
import { addTimeBlock } from '../../services/barber.service';

interface NluConfirmState {
  startAt?: string; // ISO — passed in via ctx.scene.enter(id, state)
  endAt?: string;
  blockType?: BlockType;
  label?: string;
}

/**
 * Confirms an auto-parsed "close time" request (see nlp/ruTimeOffParser.ts) before
 * actually blocking anything. Unlike the other scenes this has no back-navigation or
 * field mutation, so it just reads its parameters straight out of `ctx.wizard.state`
 * (the initialState passed to scene.enter) instead of copying them into a typed
 * `ctx.scene.session` draft first — there's nothing to mutate between the two steps.
 */
export const nluConfirmScene = new Scenes.WizardScene<BotContext>(
  'nluConfirm',

  async (ctx) => {
    const init = (ctx.wizard.state ?? {}) as NluConfirmState;
    if (!init.startAt || !init.endAt || !ctx.barber) {
      await ctx.scene.leave();
      return;
    }
    await ctx.reply(msg.barber.nluConfirm(init.label ?? ''), yesNoKeyboard(CB.NLU_APPLY, CB.NLU_DISCARD));
    ctx.wizard.next();
  },

  async (ctx) => {
    const init = (ctx.wizard.state ?? {}) as NluConfirmState;
    const data = getCallbackData(ctx);

    if (data === CB.NLU_APPLY) {
      await ctx.answerCbQuery();
      if (ctx.barber && init.startAt && init.endAt) {
        await addTimeBlock(ctx.barber.id, new Date(init.startAt), new Date(init.endAt), init.blockType ?? BlockType.MANUAL);
        await ctx.editMessageText('🚫 Готово, время заблокировано.');
      } else {
        await ctx.editMessageText(msg.common.error);
      }
      await ctx.scene.leave();
      return;
    }

    if (data === CB.NLU_DISCARD) {
      await ctx.answerCbQuery();
      await ctx.editMessageText(msg.common.cancelled);
      await ctx.scene.leave();
    }
  },
);

nluConfirmScene.use(sceneEscapeHatches());
