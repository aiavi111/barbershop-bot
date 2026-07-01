import { describe, it, expect } from 'vitest';
import { parseRuTimeOffMessage } from '../src/nlp/ruTimeOffParser';
import { dayjs, SHOP_TZ } from '../src/utils/datetime';

const now = dayjs.tz('2026-07-01 10:00', 'YYYY-MM-DD HH:mm', SHOP_TZ);

function wall(dateKey: string, hm: string) {
  return dayjs.tz(`${dateKey} ${hm}`, 'YYYY-MM-DD HH:mm', SHOP_TZ).toDate();
}

describe('parseRuTimeOffMessage', () => {
  it('parses "Сегодня занят с 14 до 17"', () => {
    const r = parseRuTimeOffMessage('Сегодня занят с 14 до 17', now);
    expect(r?.kind).toBe('RANGE');
    expect(r?.startAt).toEqual(wall('2026-07-01', '14:00'));
    expect(r?.endAt).toEqual(wall('2026-07-01', '17:00'));
  });

  it('parses "Завтра с 10 до 12"', () => {
    const r = parseRuTimeOffMessage('Завтра с 10 до 12', now);
    expect(r?.kind).toBe('RANGE');
    expect(r?.startAt).toEqual(wall('2026-07-02', '10:00'));
    expect(r?.endAt).toEqual(wall('2026-07-02', '12:00'));
  });

  it('parses "15 июля с 15:00 до 18:00"', () => {
    const r = parseRuTimeOffMessage('15 июля с 15:00 до 18:00', now);
    expect(r?.kind).toBe('RANGE');
    expect(r?.startAt).toEqual(wall('2026-07-15', '15:00'));
    expect(r?.endAt).toEqual(wall('2026-07-15', '18:00'));
  });

  it('parses "Не работаю сегодня"', () => {
    const r = parseRuTimeOffMessage('Не работаю сегодня', now);
    expect(r?.kind).toBe('FULL_DAY');
    expect(r?.startAt).toEqual(wall('2026-07-01', '00:00'));
    expect(r?.endAt).toEqual(wall('2026-07-02', '00:00'));
  });

  it('parses "Отпуск с 10 по 20 августа"', () => {
    const r = parseRuTimeOffMessage('Отпуск с 10 по 20 августа', now);
    expect(r?.kind).toBe('VACATION');
    expect(r?.startAt).toEqual(wall('2026-08-10', '00:00'));
    expect(r?.endAt).toEqual(wall('2026-08-21', '00:00'));
  });

  it('parses vacation spanning two explicit months', () => {
    const r = parseRuTimeOffMessage('Отпуск с 28 июля по 3 августа', now);
    expect(r?.kind).toBe('VACATION');
    expect(r?.startAt).toEqual(wall('2026-07-28', '00:00'));
    expect(r?.endAt).toEqual(wall('2026-08-04', '00:00'));
  });

  it('is case-insensitive and tolerant of extra whitespace', () => {
    const r = parseRuTimeOffMessage('  ЗАВТРА   с  10   до  12  ', now);
    expect(r?.kind).toBe('RANGE');
  });

  it('returns null for unrecognized text', () => {
    expect(parseRuTimeOffMessage('Привет, как дела?', now)).toBeNull();
  });

  it('returns null when end time is before start time', () => {
    expect(parseRuTimeOffMessage('Сегодня с 18 до 10', now)).toBeNull();
  });

  it('returns null for an impossible date like 30 февраля', () => {
    expect(parseRuTimeOffMessage('30 февраля с 10 до 12', now)).toBeNull();
  });

  it('rolls an already-passed explicit date to next year', () => {
    const laterNow = dayjs.tz('2026-12-25 10:00', 'YYYY-MM-DD HH:mm', SHOP_TZ);
    const r = parseRuTimeOffMessage('1 января с 10 до 12', laterNow);
    expect(r?.kind).toBe('RANGE');
    expect(r?.startAt).toEqual(wall('2027-01-01', '10:00'));
  });
});
