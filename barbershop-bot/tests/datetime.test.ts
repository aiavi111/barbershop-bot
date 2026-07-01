import { describe, it, expect } from 'vitest';
import {
  dayBoundsUtc,
  shopWallTimeToUtc,
  formatDateHuman,
  relativeDayLabel,
  todayKey,
  addDaysKey,
  minutesSinceMidnightShopTz,
} from '../src/utils/datetime';

describe('datetime utils', () => {
  it('shopWallTimeToUtc + minutesSinceMidnightShopTz round-trip', () => {
    const d = shopWallTimeToUtc('2026-07-15', 16 * 60 + 30);
    expect(minutesSinceMidnightShopTz(d)).toBe(16 * 60 + 30);
  });

  it('dayBoundsUtc end equals the next day start', () => {
    const a = dayBoundsUtc('2026-07-15');
    const b = dayBoundsUtc('2026-07-16');
    expect(a.end).toEqual(b.start);
  });

  it('formatDateHuman renders genitive month names', () => {
    const d = shopWallTimeToUtc('2026-07-15', 0);
    expect(formatDateHuman(d)).toBe('15 июля');
  });

  it('relativeDayLabel recognizes today and tomorrow', () => {
    expect(relativeDayLabel(todayKey())).toBe('Сегодня');
    expect(relativeDayLabel(addDaysKey(todayKey(), 1))).toBe('Завтра');
  });
});
