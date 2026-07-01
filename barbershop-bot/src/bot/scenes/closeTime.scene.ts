import { Scenes } from 'telegraf';
import { BlockType } from '@prisma/client';
import type { BotContext } from '../types';
import type { CloseTimeDraft } from '../../types';
import { sceneEscapeHatches, showStep, getCallbackData, getMessageText } from './common/sceneHelpers';
import { backCancelKeyboard, confirmCancelKeyboard } from '../keyboards/common.keyboards';
import { datePickerKeyboard } from '../keyboards/picker.keyboards';
import { CB, parseCB } from '../../constants/callbacks';
import { msg } from '../../constants/messages';
import { addTimeBlock } from '../../services/barber.service';
import { listBookingsOverlapping, clientNameOf } from '../../services/booking.service';
import { hhmmToMinutes, minutesToHHMM } from '../../utils/format';
import { formatDateKeyShort, formatTime, shopWallTimeToUtc } from '../../utils/datetime';
import { env } from '../../config/env';

async function renderDate(ctx: BotContext, draft: CloseTimeDraft) {
  await showStep(ctx, draft, msg.barber.closeTimeAskDate, datePickerKeyboard(env.BOOKING_MAX_DAYS_AHEAD, false));
}

async function renderStart(ctx: BotContext, draft: CloseTimeDraft, header?: string) {
  const text = header ? `${header}\n\n${msg.barber.closeTimeAskStart}` : msg.barber.closeTimeAskStart;
  await showStep(ctx, draft, text, backCancelKeyboard(true));
}

async function renderEnd(ctx: BotContext, draft: CloseTimeDraft, header?: string) {
  const text = header ? `${header}\n\n${msg.barber.closeTimeAskEnd}` : msg.barber.closeTimeAskEnd;
  await showStep(ctx, draft, text, backCancelKeyboard(true));
}

async function renderConfirm(ctx: BotContext, draft: CloseTimeDraft) {
  const startAt = shopWallTimeToUtc(draft.dateKey!, draft.startMinutes!);
  const endAt = shopWallTimeToUtc(draft.dateKey!, draft.endMinutes!);
  const conflicts = ctx.barber ? await listBookingsOverlapping(ctx.barber.id, startAt, endAt) : [];

  let text = msg.barber.closeTimeConfirm(
    formatDateKeyShort(draft.dateKey!),
    minutesToHHMM(draft.startMinutes!),
    minutesToHHMM(draft.endMinutes!),
  );
  if (conflicts.length) {
    const list = conflicts.map((b) => `• ${formatTime(b.startAt)} — ${clientNameOf(b)}`).join('\n');
    text = `⚠️ На это время уже есть записи:\n${list}\n\n${text}`;
  }
  await showStep(ctx, draft, text, confirmCancelKeyboard());
}

export const closeTimeScene = new Scenes.WizardScene<BotContext>(
  'closeTime',

  async (ctx) => {
    const draft: CloseTimeDraft = { stage: 'DATE' };
    ctx.scene.session.closeTimeDraft = draft;
    ctx.wizard.next();
    await renderDate(ctx, draft);
  },

  async (ctx) => {
    const draft = ctx.scene.session.closeTimeDraft;
    if (!draft || !ctx.barber) {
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

    if (data === CB.BACK) {
      await ctx.answerCbQuery();
      if (draft.stage === 'START') {
        draft.stage = 'DATE';
        await renderDate(ctx, draft);
      } else if (draft.stage === 'END') {
        draft.stage = 'START';
        await renderStart(ctx, draft);
      } else if (draft.stage === 'CONFIRM') {
        draft.stage = 'END';
        await renderEnd(ctx, draft);
      } else {
        await ctx.editMessageText(msg.common.cancelled);
        await ctx.scene.leave();
      }
      return;
    }

    if (draft.stage === 'DATE') {
      if (!data) return;
      const [prefix, dateKey] = parseCB(data);
      if (prefix !== CB.DATE || !dateKey) return;
      draft.dateKey = dateKey;
      draft.stage = 'START';
      await renderStart(ctx, draft);
      return;
    }

    if (draft.stage === 'START') {
      const text = getMessageText(ctx);
      if (!text) return;
      const minutes = hhmmToMinutes(text);
      if (minutes === null) {
        await renderStart(ctx, draft, msg.barber.invalidTime);
        return;
      }
      draft.startMinutes = minutes;
      draft.stage = 'END';
      await renderEnd(ctx, draft);
      return;
    }

    if (draft.stage === 'END') {
      const text = getMessageText(ctx);
      if (!text) return;
      const minutes = hhmmToMinutes(text);
      if (minutes === null) {
        await renderEnd(ctx, draft, msg.barber.invalidTime);
        return;
      }
      if (minutes <= draft.startMinutes!) {
        await renderEnd(ctx, draft, msg.barber.endBeforeStart);
        return;
      }
      draft.endMinutes = minutes;
      draft.stage = 'CONFIRM';
      await renderConfirm(ctx, draft);
      return;
    }

    if (draft.stage === 'CONFIRM') {
      if (data !== CB.CONFIRM) return;
      await ctx.answerCbQuery();
      const startAt = shopWallTimeToUtc(draft.dateKey!, draft.startMinutes!);
      const endAt = shopWallTimeToUtc(draft.dateKey!, draft.endMinutes!);
      await addTimeBlock(ctx.barber.id, startAt, endAt, BlockType.MANUAL);
      await ctx.editMessageText(
        msg.barber.closeTimeDone(formatDateKeyShort(draft.dateKey!), minutesToHHMM(draft.startMinutes!), minutesToHHMM(draft.endMinutes!)),
      );
      await ctx.scene.leave();
    }
  },
);

closeTimeScene.use(sceneEscapeHatches());
