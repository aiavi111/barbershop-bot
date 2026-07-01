import { Markup } from 'telegraf';
import { BARBER_MENU } from '../../constants/buttons';

export function barberMainMenuKeyboard() {
  return Markup.keyboard([
    [BARBER_MENU.TODAY, BARBER_MENU.SCHEDULE],
    [BARBER_MENU.CLOSE_TIME, BARBER_MENU.FREE_TIME],
    [BARBER_MENU.VACATION],
  ]).resize();
}
