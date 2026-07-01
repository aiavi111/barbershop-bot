import { Markup, Scenes } from 'telegraf';
import type { BotContext } from '../types';
import type { AdminBarberScheduleDraft } from '../../types';
import { sceneEscapeHatches, showStep, getCallbackData, getMessageText } from './common/sceneHelpers';
import { backCancelKeyboard } from '../keyboards/common.keyboards';
import { CB, buildCB, parseCB } from '../../constants/callbacks';
import { msg } from '../../constants/messages';
import { getBarberById, getWorkingHours, setWorkingHoursForDay, setWorkingHoursForAllDays } from '../../services/barber.service';
import { hhmmToMinutes, minutesToHHMM } from '../../utils/format';
import { RU_WEEKDAYS } from '../../utils/datetime';

const RU_WEEKDAY_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
// Displayed Monday-first for a natural weekly view, even though weekday 0=Sunday internally.
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function parseShiftInput(text: string): Array<{ startMin: number; endMin: number }> | null {
  const trimmed = text.trim();
  if (trimmed === '-' || trimmed.toLowerCase() === 'выходной') return [];
  const parts = trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return null;

  const shifts: Array<{ startMin: number; endMin: number }> = [];
  for (const part of parts) {
    const m = /^(\d{1,2}[:.]\d{2})\s*-\s*(\d{1,2}[:.]\d{2})$/.exec(part);
    if (!m) return null;
    const start = hhmmToMinutes(m[1]);
    const end = hhmmToMinutes(m[2]);
    if (start === null || end === null || end <= start) return null;
    shifts.push({ startMin: start, endMin: end });
  }
  return shifts;
}

async function renderWeekdayPicker(ctx: BotContext, draft: AdminBarberScheduleDraft, header?: string) {
  const [barber, hours] = await Promise.all([getBarberById(draft.barberId), getWorkingHours(draft.barberId)]);

  const summaryByDay = new Map<number, string>();
  for (const wh of hours) {
    const s = `${minutesToHHMM(wh.startMin)}-${minutesToHHMM(wh.endMin)}`;
    summaryByDay.set(wh.weekday, summaryByDay.has(wh.weekday) ? `${summaryByDay.get(wh.weekday)}, ${s}` : s);
  }

  const rows = DISPLAY_ORDER.map((weekday) => [
    Markup.button.callback(
      `${RU_WEEKDAY_SHORT[weekday]}: ${summaryByDay.get(weekday) ?? 'выходной'}`,
      buildCB(CB.ADMIN_BARBER_SCHEDULE_DAY, weekday),
    ),
  ]);
  rows.push([Markup.button.callback(msg.admin.barberApplyToAllDays, CB.ADMIN_BARBER_SCHEDULE_ALL)]);
  rows.push([Markup.button.callback('✅ Готово', CB.CONFIRM)]);

  const base = msg.admin.barberScheduleHeader(barber?.displayName ?? '');
  const text = header ? `${header}\n\n${base}` : base;
  await showStep(ctx, draft, text, Markup.inlineKeyboard(rows));
}

async function renderShiftInput(ctx: BotContext, draft: AdminBarberScheduleDraft, header?: string) {
  const dayLabel = draft.weekday === undefined ? 'всех дней недели' : RU_WEEKDAYS[draft.weekday];
  const base = msg.admin.barberScheduleAskShift(dayLabel);
  const text = header ? `${header}\n\n${base}` : base;
  await showStep(ctx, draft, text, backCancelKeyboard(true));
}

export const adminBarberScheduleScene = new Scenes.WizardScene<BotContext>(
  'adminBarberSchedule',

  async (ctx) => {
    const init = (ctx.wizard.state ?? {}) as { barberId?: string };
    if (!init.barberId) {
      await ctx.scene.leave();
      return;
    }
    const draft: AdminBarberScheduleDraft = { stage: 'WEEKDAY', barberId: init.barberId };
    ctx.scene.session.adminBarberScheduleDraft = draft;
    ctx.wizard.next();
    await renderWeekdayPicker(ctx, draft);
  },

  async (ctx) => {
    const draft = ctx.scene.session.adminBarberScheduleDraft;
    if (!draft) {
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

    if (draft.stage === 'WEEKDAY') {
      if (!data) return;
      if (data === CB.CONFIRM) {
        await ctx.answerCbQuery();
        await ctx.editMessageText('Готово ✅');
        await ctx.scene.leave();
        return;
      }
      if (data === CB.ADMIN_BARBER_SCHEDULE_ALL) {
        await ctx.answerCbQuery();
        draft.weekday = undefined;
        draft.stage = 'SHIFT_INPUT';
        await renderShiftInput(ctx, draft);
        return;
      }
      const [prefix, weekdayStr] = parseCB(data);
      if (prefix !== CB.ADMIN_BARBER_SCHEDULE_DAY || weekdayStr === undefined) return;
      await ctx.answerCbQuery();
      draft.weekday = Number(weekdayStr);
      draft.stage = 'SHIFT_INPUT';
      await renderShiftInput(ctx, draft);
      return;
    }

    if (draft.stage === 'SHIFT_INPUT') {
      if (data === CB.BACK) {
        await ctx.answerCbQuery();
        draft.stage = 'WEEKDAY';
        await renderWeekdayPicker(ctx, draft);
        return;
      }
      const text = getMessageText(ctx)?.trim();
      if (!text) return;
      const shifts = parseShiftInput(text);
      if (shifts === null) {
        await renderShiftInput(ctx, draft, msg.admin.barberScheduleInvalid);
        return;
      }
      if (draft.weekday === undefined) {
        await setWorkingHoursForAllDays(draft.barberId, shifts);
      } else {
        await setWorkingHoursForDay(draft.barberId, draft.weekday, shifts);
      }
      draft.stage = 'WEEKDAY';
      await renderWeekdayPicker(ctx, draft, msg.admin.barberScheduleSaved);
    }
  },
);

adminBarberScheduleScene.use(sceneEscapeHatches());
