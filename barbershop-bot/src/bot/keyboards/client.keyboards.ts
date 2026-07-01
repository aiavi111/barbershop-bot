import { Markup } from 'telegraf';
import { CLIENT_MENU, START_BUTTON, REQUEST_CONTACT_BUTTON } from '../../constants/buttons';

export function clientMainMenuKeyboard() {
  return Markup.keyboard([
    [CLIENT_MENU.BOOK, CLIENT_MENU.MY_BOOKINGS],
    [CLIENT_MENU.BARBERS, CLIENT_MENU.SERVICES],
    [CLIENT_MENU.CONTACTS],
  ]).resize();
}

export function startInlineKeyboard() {
  return Markup.inlineKeyboard([[Markup.button.callback(START_BUTTON, 'reg:start')]]);
}

export function requestContactKeyboard() {
  return Markup.keyboard([[Markup.button.contactRequest(REQUEST_CONTACT_BUTTON)]]).resize();
}
