import type { Dayjs } from 'dayjs';
import { SHOP_TZ, dayjs, dayBoundsUtc, shopWallTimeToUtc, RU_MONTHS_GENITIVE } from '../utils/datetime';
import { minutesToHHMM } from '../utils/format';

export type ParsedTimeOff =
  | { kind: 'RANGE'; startAt: Date; endAt: Date; label: string }
  | { kind: 'FULL_DAY'; startAt: Date; endAt: Date; label: string }
  | { kind: 'VACATION'; startAt: Date; endAt: Date; label: string };

const MONTH_ALT = RU_MONTHS_GENITIVE.join('|');
const EXPLICIT_DATE_RE = new RegExp(`(\\d{1,2})\\s+(${MONTH_ALT})`, 'i');
const VACATION_TWO_MONTHS_RE = new RegExp(`с\\s+(\\d{1,2})\\s+(${MONTH_ALT})\\s+по\\s+(\\d{1,2})\\s+(${MONTH_ALT})`, 'i');
const VACATION_ONE_MONTH_RE = new RegExp(`с\\s+(\\d{1,2})\\s+по\\s+(\\d{1,2})\\s+(${MONTH_ALT})`, 'i');
const TIME_RANGE_RE = /с\s+(\d{1,2})[:.]?(\d{2})?\s*(?:до|-|—)\s*(\d{1,2})[:.]?(\d{2})?/i;
const NOT_WORKING_RE = /не работаю|выходной/i;
const VACATION_KEYWORD_RE = /отпуск/i;

/** Sentinel meaning "an explicit date pattern was found in the text, but it doesn't exist on the calendar". */
const INVALID_DATE = Symbol('INVALID_DATE');

function pad2(n: number): string {
  return n.toString().padStart(2, '0');
}

/** Builds a valid shop-local dateKey from a day-of-month + month index, rolling to next year if the date already passed. */
function resolveExplicitDate(day: number, monthIdx: number, now: Dayjs): string | null {
  if (day < 1 || day > 31 || monthIdx < 0) return null;
  let year = now.year();
  let candidate = dayjs.tz(`${year}-${pad2(monthIdx + 1)}-${pad2(day)}`, 'YYYY-MM-DD', SHOP_TZ);
  if (!candidate.isValid() || candidate.date() !== day) return null; // e.g. "30 февраля"
  if (candidate.isBefore(now, 'day')) {
    candidate = candidate.add(1, 'year');
    if (candidate.date() !== day) return null;
  }
  return candidate.format('YYYY-MM-DD');
}

type DayReference = { dateKey: string; label: string };

/**
 * Resolves "сегодня" / "завтра" / an explicit "DD <month>" mention in free text.
 * Returns `null` when no day-reference is present at all (caller may default to today).
 * Returns `INVALID_DATE` when a date-shaped reference IS present but isn't a real
 * calendar date (e.g. "30 февраля") — callers must treat this as a hard parse failure
 * rather than silently falling back to "today".
 */
function resolveDayReference(text: string, now: Dayjs): DayReference | null | typeof INVALID_DATE {
  if (/сегодня/i.test(text)) {
    return { dateKey: now.format('YYYY-MM-DD'), label: 'Сегодня' };
  }
  if (/завтра/i.test(text)) {
    return { dateKey: now.add(1, 'day').format('YYYY-MM-DD'), label: 'Завтра' };
  }
  const m = EXPLICIT_DATE_RE.exec(text);
  if (m) {
    const day = Number(m[1]);
    const monthIdx = RU_MONTHS_GENITIVE.indexOf(m[2].toLowerCase());
    const dateKey = resolveExplicitDate(day, monthIdx, now);
    if (!dateKey) return INVALID_DATE;
    return { dateKey, label: `${day} ${RU_MONTHS_GENITIVE[monthIdx]}` };
  }
  return null;
}

/**
 * Parses free-form Russian text a barber might send instead of using the buttons, e.g.:
 *   "Сегодня занят с 14 до 17", "Завтра с 10 до 12", "15 июля с 15:00 до 18:00",
 *   "Не работаю сегодня", "Отпуск с 10 по 20 августа".
 * Returns null when nothing recognizable is found — caller should fall back to the
 * button-driven flow and/or show a hint with examples.
 *
 * `now` must be a shop-timezone-aware dayjs instant (see utils/datetime.ts shopNow()),
 * passed explicitly so this function stays pure and deterministic for unit testing.
 */
export function parseRuTimeOffMessage(rawText: string, now: Dayjs): ParsedTimeOff | null {
  const text = rawText.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!text) return null;

  if (VACATION_KEYWORD_RE.test(text)) {
    let day1: number, day2: number, monthIdx1: number, monthIdx2: number;
    const m2 = VACATION_TWO_MONTHS_RE.exec(text);
    if (m2) {
      day1 = Number(m2[1]);
      monthIdx1 = RU_MONTHS_GENITIVE.indexOf(m2[2].toLowerCase());
      day2 = Number(m2[3]);
      monthIdx2 = RU_MONTHS_GENITIVE.indexOf(m2[4].toLowerCase());
    } else {
      const m1 = VACATION_ONE_MONTH_RE.exec(text);
      if (!m1) return null;
      day1 = Number(m1[1]);
      day2 = Number(m1[2]);
      monthIdx2 = RU_MONTHS_GENITIVE.indexOf(m1[3].toLowerCase());
      monthIdx1 = monthIdx2;
    }
    const startKey = resolveExplicitDate(day1, monthIdx1, now);
    let endKey = resolveExplicitDate(day2, monthIdx2, now);
    if (!startKey || !endKey) return null;
    // If the resolved end lands before the start (e.g. year rollover edge case), push a year forward.
    if (dayjs.tz(endKey, 'YYYY-MM-DD', SHOP_TZ).isBefore(dayjs.tz(startKey, 'YYYY-MM-DD', SHOP_TZ))) {
      endKey = dayjs.tz(endKey, 'YYYY-MM-DD', SHOP_TZ).add(1, 'year').format('YYYY-MM-DD');
    }
    const startAt = dayBoundsUtc(startKey).start;
    const endAt = dayBoundsUtc(endKey).end;
    const label = `${day1} ${RU_MONTHS_GENITIVE[monthIdx1]} — ${day2} ${RU_MONTHS_GENITIVE[monthIdx2]}`;
    return { kind: 'VACATION', startAt, endAt, label };
  }

  if (NOT_WORKING_RE.test(text)) {
    const ref = resolveDayReference(text, now);
    if (ref === INVALID_DATE) return null;
    const finalRef = ref ?? { dateKey: now.format('YYYY-MM-DD'), label: 'Сегодня' };
    const { start, end } = dayBoundsUtc(finalRef.dateKey);
    return { kind: 'FULL_DAY', startAt: start, endAt: end, label: `${finalRef.label} (весь день)` };
  }

  const tm = TIME_RANGE_RE.exec(text);
  if (tm) {
    const startH = Number(tm[1]);
    const startM = Number(tm[2] ?? '0');
    const endH = Number(tm[3]);
    const endM = Number(tm[4] ?? '0');
    if (startH > 23 || endH > 23 || startM > 59 || endM > 59) return null;
    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;
    if (endMinutes <= startMinutes) return null;

    const ref = resolveDayReference(text, now);
    if (ref === INVALID_DATE) return null;
    const finalRef = ref ?? { dateKey: now.format('YYYY-MM-DD'), label: 'Сегодня' };
    const startAt = shopWallTimeToUtc(finalRef.dateKey, startMinutes);
    const endAt = shopWallTimeToUtc(finalRef.dateKey, endMinutes);
    const label = `${finalRef.label}, ${minutesToHHMM(startMinutes)}–${minutesToHHMM(endMinutes)}`;
    return { kind: 'RANGE', startAt, endAt, label };
  }

  return null;
}
