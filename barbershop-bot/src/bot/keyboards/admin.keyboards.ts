import { Markup } from 'telegraf';
import { ADMIN_MENU } from '../../constants/buttons';

export function adminMainMenuKeyboard() {
  return Markup.keyboard([
    [ADMIN_MENU.ADD_BOOKING, ADMIN_MENU.DELETE_BOOKING],
    [ADMIN_MENU.BARBERS, ADMIN_MENU.SERVICES],
    [ADMIN_MENU.SETTINGS],
  ]).resize();
}
