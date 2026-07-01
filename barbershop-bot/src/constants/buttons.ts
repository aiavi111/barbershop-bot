/**
 * All Reply-Keyboard button captions live here so that the keyboard builders and the
 * `bot.hears(...)` matchers can both import the same literal — no risk of typo drift.
 */

export const START_BUTTON = '🚀 Начать';
export const REQUEST_CONTACT_BUTTON = '📱 Отправить номер телефона';

export const CLIENT_MENU = {
  BOOK: '✂️ Записаться',
  MY_BOOKINGS: '📅 Мои записи',
  BARBERS: '👨‍🔧 Барберы',
  SERVICES: '💈 Услуги',
  CONTACTS: '📞 Контакты',
} as const;

export const BARBER_MENU = {
  TODAY: '📅 Сегодня',
  SCHEDULE: '📆 Расписание',
  CLOSE_TIME: '🚫 Закрыть время',
  FREE_TIME: '✅ Освободить время',
  VACATION: '🌴 Отпуск',
} as const;

export const ADMIN_MENU = {
  ADD_BOOKING: '➕ Добавить запись',
  DELETE_BOOKING: '❌ Удалить запись',
  BARBERS: '👥 Барберы',
  SERVICES: '💈 Услуги',
  SETTINGS: '⚙️ Настройки',
} as const;

export const COMMON = {
  BACK: '◀️ Назад',
  CANCEL: '❌ Отмена',
  CONFIRM: '✅ Подтвердить',
  SKIP: '⏭ Пропустить',
  DONE: '✅ Готово',
  YES: '✅ Да',
  NO: '❌ Нет',
} as const;
