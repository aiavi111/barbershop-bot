import { Markup } from 'telegraf';
import { CB, buildCB } from '../../constants/callbacks';
import { COMMON } from '../../constants/buttons';
import { relativeDayLabel, addDaysKey, todayKey, minutesSinceMidnightShopTz } from '../../utils/datetime';
import { minutesToHHMM } from '../../utils/format';

type Btn = ReturnType<typeof Markup.button.callback>;

function chunk<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows;
}

function footerRow(includeBack: boolean) {
  return includeBack
    ? [Markup.button.callback(COMMON.BACK, CB.BACK), Markup.button.callback(COMMON.CANCEL, CB.CANCEL)]
    : [Markup.button.callback(COMMON.CANCEL, CB.CANCEL)];
}

/** Inline date picker: today + `daysAhead - 1` following days, 3 per row. */
export function datePickerKeyboard(daysAhead: number, includeBack = true) {
  const start = todayKey();
  const buttons: Btn[] = [];
  for (let i = 0; i < daysAhead; i++) {
    const key = addDaysKey(start, i);
    buttons.push(Markup.button.callback(relativeDayLabel(key), buildCB(CB.DATE, key)));
  }
  const rows = chunk(buttons, 3);
  rows.push(footerRow(includeBack));
  return Markup.inlineKeyboard(rows);
}

/** Inline time-slot picker, 4 per row, built from a list of UTC Date instants. */
export function timeSlotsKeyboard(slots: Date[], includeBack = true) {
  const buttons: Btn[] = slots.map((slot) => {
    const minutes = minutesSinceMidnightShopTz(slot);
    return Markup.button.callback(minutesToHHMM(minutes), buildCB(CB.TIME, minutes));
  });
  const rows = chunk(buttons, 4);
  rows.push(footerRow(includeBack));
  return Markup.inlineKeyboard(rows);
}
