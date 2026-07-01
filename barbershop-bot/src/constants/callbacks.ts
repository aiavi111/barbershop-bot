/**
 * Central registry of callback_data prefixes used across inline keyboards.
 * Format is always colon-delimited: "<prefix>:<arg1>:<arg2>...".
 * Keeping every prefix listed here (instead of scattered string literals) avoids
 * collisions between unrelated scenes/handlers.
 */
export const CB = {
  // booking wizard
  SERVICE: 'svc',
  BARBER: 'brb',
  DATE: 'dt',
  TIME: 'tm',
  CONFIRM: 'ok',
  CANCEL: 'no',
  BACK: 'bk',
  PAGE: 'pg',

  // shortcuts from list screens
  BOOK_FROM_BARBER: 'bfb', // preselect barber, then ask service
  BOOK_FROM_SERVICE: 'bfs', // preselect service, then ask barber (normal order)

  // client "my bookings"
  MYBK_VIEW: 'mbv',
  MYBK_CANCEL: 'mbc',
  MYBK_CANCEL_YES: 'mbcy',
  MYBK_RESCHEDULE: 'mbr',

  // review
  REVIEW_RATE: 'rvr',
  REVIEW_SKIP_COMMENT: 'rvsk',

  // barber
  FREE_BLOCK: 'fbl', // unblock a TimeBlock
  FREE_BLOCK_YES: 'fbly',
  FREE_BLOCK_NO: 'fbln',
  NLU_APPLY: 'nlu_ok',
  NLU_DISCARD: 'nlu_no',

  // admin bookings
  ADMIN_DEL_LIST: 'adl',
  ADMIN_DEL_CONFIRM: 'adc',

  // admin barbers
  ADMIN_BARBER_VIEW: 'abv',
  ADMIN_BARBER_ADD: 'aba',
  ADMIN_BARBER_EDIT_NAME: 'aben',
  ADMIN_BARBER_EDIT_SCHEDULE: 'abes',
  ADMIN_BARBER_TOGGLE_SVC: 'abts',
  ADMIN_BARBER_SCHEDULE_DAY: 'absd',
  ADMIN_BARBER_SCHEDULE_ALL: 'absa',
  ADMIN_BARBER_DEACTIVATE: 'abd',
  ADMIN_BARBER_REACTIVATE: 'abr',
  ADMIN_BARBER_REMOVE_SHIFT: 'abrs',

  // admin services
  ADMIN_SVC_VIEW: 'asv',
  ADMIN_SVC_ADD: 'asa',
  ADMIN_SVC_EDIT: 'ase',
  ADMIN_SVC_DEACTIVATE: 'asd',
  ADMIN_SVC_REACTIVATE: 'asr',

  // admin settings
  ADMIN_SETTINGS_EDIT_CONTACTS: 'asec',

  NOOP: 'noop',
} as const;

export function buildCB(prefix: string, ...parts: Array<string | number>): string {
  return [prefix, ...parts].join(':');
}

export function parseCB(data: string): string[] {
  return data.split(':');
}
