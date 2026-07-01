import { Markup } from 'telegraf';
import { CB } from '../../constants/callbacks';
import { COMMON } from '../../constants/buttons';

export function backCancelRow(includeBack = true) {
  return includeBack
    ? [Markup.button.callback(COMMON.BACK, CB.BACK), Markup.button.callback(COMMON.CANCEL, CB.CANCEL)]
    : [Markup.button.callback(COMMON.CANCEL, CB.CANCEL)];
}

export function backCancelKeyboard(includeBack = true) {
  return Markup.inlineKeyboard([backCancelRow(includeBack)]);
}

export function confirmCancelKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback(COMMON.CONFIRM, CB.CONFIRM), Markup.button.callback(COMMON.CANCEL, CB.CANCEL)],
  ]);
}

export function cancelOnlyKeyboard() {
  return Markup.inlineKeyboard([[Markup.button.callback(COMMON.CANCEL, CB.CANCEL)]]);
}

export function yesNoKeyboard(yesData: string, noData: string) {
  return Markup.inlineKeyboard([[Markup.button.callback(COMMON.YES, yesData), Markup.button.callback(COMMON.NO, noData)]]);
}

export function skipKeyboard(skipData: string) {
  return Markup.inlineKeyboard([[Markup.button.callback(COMMON.SKIP, skipData)]]);
}
