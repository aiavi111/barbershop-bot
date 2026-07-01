import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import isBetween from 'dayjs/plugin/isBetween';
import { env } from '../config/env';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);
dayjs.extend(isSameOrAfter);
dayjs.extend(isSameOrBefore);
dayjs.extend(isBetween);

/** IANA timezone the whole shop operates in (single-location bot, see .env TIMEZONE). */
export const SHOP_TZ = env.TIMEZONE;

export const RU_MONTHS_GENITIVE = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

export const RU_MONTHS_NOMINATIVE = [
  'январь', 'февраль', 'март', 'апрель', 'май', 'июнь',
  'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь',
];

export const RU_WEEKDAYS = [
  'воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота',
];

export const RU_WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

function pad2(n: number): string {
  return n.toString().padStart(2, '0');
}

/** "Now", shop-timezone-aware. */
export function shopNow() {
  return dayjs().tz(SHOP_TZ);
}

/** Convert a stored UTC Date into a shop-tz-aware dayjs instance. */
export function toShopTz(d: Date | string) {
  return dayjs(d).tz(SHOP_TZ);
}

/** "YYYY-MM-DD" key, evaluated in shop-local time. */
export function todayKey(): string {
  return shopNow().format('YYYY-MM-DD');
}

export function dateKeyFrom(d: Date): string {
  return toShopTz(d).format('YYYY-MM-DD');
}

export function addDaysKey(dateKey: string, days: number): string {
  return dayjs.tz(dateKey, 'YYYY-MM-DD', SHOP_TZ).add(days, 'day').format('YYYY-MM-DD');
}

export function isPastKey(dateKey: string): boolean {
  return dayjs.tz(dateKey, 'YYYY-MM-DD', SHOP_TZ).endOf('day').isBefore(shopNow());
}

/** Build a UTC Date for a specific shop-local wall-clock moment ("2026-07-15" + 16:00). */
export function shopWallTimeToUtc(dateKey: string, minutesFromMidnight: number): Date {
  const h = Math.floor(minutesFromMidnight / 60);
  const m = minutesFromMidnight % 60;
  return dayjs
    .tz(`${dateKey} ${pad2(h)}:${pad2(m)}`, 'YYYY-MM-DD HH:mm', SHOP_TZ)
    .utc()
    .toDate();
}

/** Start (inclusive) / end (exclusive) of a shop-local day, as UTC Date boundaries. */
export function dayBoundsUtc(dateKey: string): { start: Date; end: Date } {
  const start = dayjs.tz(dateKey, 'YYYY-MM-DD', SHOP_TZ).startOf('day');
  const end = start.add(1, 'day');
  return { start: start.utc().toDate(), end: end.utc().toDate() };
}

/** Weekday index (0=Sunday..6=Saturday), matching Prisma WorkingHour.weekday, in shop-local time. */
export function shopWeekday(d: Date): number {
  return toShopTz(d).day();
}

export function weekdayOfKey(dateKey: string): number {
  return dayjs.tz(dateKey, 'YYYY-MM-DD', SHOP_TZ).day();
}

export function minutesSinceMidnightShopTz(d: Date): number {
  const t = toShopTz(d);
  return t.hour() * 60 + t.minute();
}

export function formatTime(d: Date): string {
  return toShopTz(d).format('HH:mm');
}

export function formatDateHuman(d: Date): string {
  const t = toShopTz(d);
  return `${t.date()} ${RU_MONTHS_GENITIVE[t.month()]}`;
}

export function formatDateWithWeekday(d: Date): string {
  const t = toShopTz(d);
  return `${RU_WEEKDAYS[t.day()]}, ${t.date()} ${RU_MONTHS_GENITIVE[t.month()]}`;
}

export function formatDateFull(d: Date): string {
  const t = toShopTz(d);
  return `${t.date()} ${RU_MONTHS_GENITIVE[t.month()]} ${t.year()}`;
}

export function formatDateKeyShort(dateKey: string): string {
  const t = dayjs.tz(dateKey, 'YYYY-MM-DD', SHOP_TZ);
  return `${t.date()} ${RU_MONTHS_GENITIVE[t.month()]}`;
}

/** "Сегодня" / "Завтра" / "пт, 18 июля" — used for date-picker buttons and labels. */
export function relativeDayLabel(dateKey: string): string {
  const today = todayKey();
  if (dateKey === today) return 'Сегодня';
  if (dateKey === addDaysKey(today, 1)) return 'Завтра';
  const t = dayjs.tz(dateKey, 'YYYY-MM-DD', SHOP_TZ);
  return `${RU_WEEKDAYS_SHORT[t.day()]}, ${t.date()} ${RU_MONTHS_GENITIVE[t.month()]}`;
}

export { dayjs };
