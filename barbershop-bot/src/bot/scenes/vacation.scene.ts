import { Scenes } from 'telegraf';
import { BlockType } from '@prisma/client';
import type { BotContext } from '../types';
import type { VacationDraft } from '../../types';
import { sceneEscapeHatches, showStep, getCallbackData } from './common/sceneHelpers';
import { confirmCancelKeyboard } from '../keyboards/common.keyboards';
import { datePickerKeyboard } from '../keyboards/picker.keyboards';
import { CB, parseCB } from '../../constants/callbacks';
import { msg } from '../../constants/messages';
import { addTimeBlock } from '../../services/barber.service';
import { listBookingsOverlapping, clientNameOf } from '../../services/booking.service';
import { formatDateKeyShort, formatDateHuman, formatTime, dayBoundsUtc } from '../../utils/datetime';
import { env } from '../../config/env';

async function renderStart(ctx: BotContext, draft: VacationDraft) {
  await showStep(ctx, draft, msg.barber.vacationAskStart, datePickerKeyboard(env.BOOKING_MAX_DAYS_AHEAD, false));
}

async function renderEnd(ctx: BotContext, draft: VacationDraft, header?: string) {
  const text = header ? `${header}\n\n${msg.barber.vacationAskEnd}` : msg.barber.vacationAskEnd;
  await showStep(ctx, draft, text, datePickerKeyboard(env.BOOKING_MAX_DAYS_AHEAD, true));
}

async function renderConfirm(ctx: BotContext, draft: VacationDraft) {
  const { start } = dayBoundsUtc(draft.startDateKey!);
  const { end } = dayBoundsUtc(draft.endDateKey!);
  const conflicts = ctx.barber ? await listBookingsOverlapping(ctx.barber.id, start, end) : [];

  let text = msg.barber.vacationConfirm(formatDateKeyShort(draft.startDateKey!), formatDateKeyShort(draft.endDateKey!));
  if (conflicts.length) {
    const list = conflicts.map((b) => `• ${formatDateHuman(b.startAt)} ${formatTime(b.startAt)} — ${clientNameOf(b)}`).join('\n');
    text = `⚠️ На этот период уже есть записи:\n${list}\n\n${text}`;
  }
  await showStep(ctx, draft, text, confirmCancelKeyboard());
}

export const vacationScene = new Scenes.WizardScene<BotContext>(
  'vacation',

  async (ctx) => {
    const draft: VacationDraft = { stage: 'START' };
    ctx.scene.session.vacationDraft = draft;
    ctx.wizard.next();
    await renderStart(ctx, draft);
  },

  async (ctx) => {
    const draft = ctx.scene.session.vacationDraft;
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
      if (draft.stage === 'END') {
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

    if (draft.stage === 'START') {
      if (!data) return;
      const [prefix, dateKey] = parseCB(data);
      if (prefix !== CB.DATE || !dateKey) return;
      draft.startDateKey = dateKey;
      draft.stage = 'END';
      await renderEnd(ctx, draft);
      return;
    }

    if (draft.stage === 'END') {
      if (!data) return;
      const [prefix, dateKey] = parseCB(data);
      if (prefix !== CB.DATE || !dateKey) return;
      if (dateKey < draft.startDateKey!) {
        await renderEnd(ctx, draft, msg.barber.vacationEndBeforeStart);
        return;
      }
      draft.endDateKey = dateKey;
      draft.stage = 'CONFIRM';
      await renderConfirm(ctx, draft);
      return;
    }

    if (draft.stage === 'CONFIRM') {
      if (data !== CB.CONFIRM) return;
      await ctx.answerCbQuery();
      const { start } = dayBoundsUtc(draft.startDateKey!);
      const { end } = dayBoundsUtc(draft.endDateKey!);
      await addTimeBlock(ctx.barber.id, start, end, BlockType.VACATION);
      await ctx.editMessageText(msg.barber.vacationDone(formatDateKeyShort(draft.startDateKey!), formatDateKeyShort(draft.endDateKey!)));
      await ctx.scene.leave();
    }
  },
);

vacationScene.use(sceneEscapeHatches());
