import { describe, it, expect } from 'vitest';
import { computeFreeSlots } from '../src/services/schedule.logic';
import { dayjs, SHOP_TZ, shopWallTimeToUtc } from '../src/utils/datetime';

const dateKey = '2026-07-01';
const weekday = dayjs.tz(dateKey, 'YYYY-MM-DD', SHOP_TZ).day();
const FAR_PAST = new Date(0);

describe('computeFreeSlots', () => {
  it('generates evenly spaced slots across a shift with no obstacles', () => {
    const slots = computeFreeSlots({
      dateKey,
      weekday,
      workingHours: [{ weekday, startMin: 9 * 60, endMin: 18 * 60 }],
      blocks: [],
      bookings: [],
      serviceDurationMin: 60,
      slotStepMin: 30,
      now: FAR_PAST,
      minNoticeMin: 0,
    });
    expect(slots[0]).toEqual(shopWallTimeToUtc(dateKey, 9 * 60));
    expect(slots[slots.length - 1]).toEqual(shopWallTimeToUtc(dateKey, 17 * 60));
    // last possible start is 17:00 (17:00+60=18:00 fits exactly); 17:30 would overrun.
    expect(slots.some((s) => s.getTime() === shopWallTimeToUtc(dateKey, 17 * 60 + 30).getTime())).toBe(false);
  });

  it('returns nothing on a day the barber has no shift', () => {
    const otherWeekday = (weekday + 1) % 7;
    const slots = computeFreeSlots({
      dateKey,
      weekday,
      workingHours: [{ weekday: otherWeekday, startMin: 9 * 60, endMin: 18 * 60 }],
      blocks: [],
      bookings: [],
      serviceDurationMin: 60,
      slotStepMin: 30,
      now: FAR_PAST,
      minNoticeMin: 0,
    });
    expect(slots).toHaveLength(0);
  });

  it('excludes slots that overlap an existing booking', () => {
    const slots = computeFreeSlots({
      dateKey,
      weekday,
      workingHours: [{ weekday, startMin: 9 * 60, endMin: 18 * 60 }],
      blocks: [],
      bookings: [{ startAt: shopWallTimeToUtc(dateKey, 12 * 60), endAt: shopWallTimeToUtc(dateKey, 13 * 60) }],
      serviceDurationMin: 60,
      slotStepMin: 30,
      now: FAR_PAST,
      minNoticeMin: 0,
    });
    expect(slots.some((s) => s.getTime() === shopWallTimeToUtc(dateKey, 12 * 60).getTime())).toBe(false);
    expect(slots.some((s) => s.getTime() === shopWallTimeToUtc(dateKey, 9 * 60).getTime())).toBe(true);
    expect(slots.some((s) => s.getTime() === shopWallTimeToUtc(dateKey, 13 * 60).getTime())).toBe(true);
  });

  it('excludes slots inside a manual TimeBlock (closed / vacation)', () => {
    const slots = computeFreeSlots({
      dateKey,
      weekday,
      workingHours: [{ weekday, startMin: 9 * 60, endMin: 18 * 60 }],
      blocks: [{ startAt: shopWallTimeToUtc(dateKey, 9 * 60), endAt: shopWallTimeToUtc(dateKey, 18 * 60) }],
      bookings: [],
      serviceDurationMin: 30,
      slotStepMin: 30,
      now: FAR_PAST,
      minNoticeMin: 0,
    });
    expect(slots).toHaveLength(0);
  });

  it('treats the gap between two shifts as an implicit break', () => {
    const slots = computeFreeSlots({
      dateKey,
      weekday,
      workingHours: [
        { weekday, startMin: 9 * 60, endMin: 13 * 60 },
        { weekday, startMin: 14 * 60, endMin: 21 * 60 },
      ],
      blocks: [],
      bookings: [],
      serviceDurationMin: 30,
      slotStepMin: 30,
      now: FAR_PAST,
      minNoticeMin: 0,
    });
    expect(slots.some((s) => s.getTime() === shopWallTimeToUtc(dateKey, 13 * 60).getTime())).toBe(false);
    expect(slots.some((s) => s.getTime() === shopWallTimeToUtc(dateKey, 13 * 60 + 30).getTime())).toBe(false);
    expect(slots.some((s) => s.getTime() === shopWallTimeToUtc(dateKey, 12 * 60 + 30).getTime())).toBe(true);
    expect(slots.some((s) => s.getTime() === shopWallTimeToUtc(dateKey, 14 * 60).getTime())).toBe(true);
  });

  it('hides slots inside the minimum-notice window', () => {
    const now = shopWallTimeToUtc(dateKey, 10 * 60); // "now" is 10:00 shop time
    const slots = computeFreeSlots({
      dateKey,
      weekday,
      workingHours: [{ weekday, startMin: 9 * 60, endMin: 12 * 60 }],
      blocks: [],
      bookings: [],
      serviceDurationMin: 30,
      slotStepMin: 30,
      now,
      minNoticeMin: 30, // earliest bookable = 10:30
    });
    expect(slots.map((s) => s.getTime())).toEqual([
      shopWallTimeToUtc(dateKey, 10 * 60 + 30).getTime(),
      shopWallTimeToUtc(dateKey, 11 * 60).getTime(),
      shopWallTimeToUtc(dateKey, 11 * 60 + 30).getTime(),
    ]);
  });
});
