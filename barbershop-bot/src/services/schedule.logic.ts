import { shopWallTimeToUtc } from '../utils/datetime';

export interface Interval {
  startAt: Date;
  endAt: Date;
}

export interface WorkingShift {
  weekday: number;
  startMin: number;
  endMin: number;
}

export interface ComputeFreeSlotsParams {
  /** Shop-local "YYYY-MM-DD" of the day we're computing slots for. */
  dateKey: string;
  /** 0=Sunday..6=Saturday, must match dateKey's actual weekday. */
  weekday: number;
  /** All of the barber's shifts (any weekday) — filtered internally by `weekday`. */
  workingHours: WorkingShift[];
  /** TimeBlock rows (manual closes + vacation) overlapping this day. */
  blocks: Interval[];
  /** CONFIRMED bookings for this barber overlapping this day. */
  bookings: Interval[];
  serviceDurationMin: number;
  slotStepMin: number;
  /** Current instant (UTC), used to hide slots that are too soon / in the past. */
  now: Date;
  minNoticeMin: number;
}

export function intervalsOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * Pure slot-availability calculator: given a barber's shifts for the weekday plus
 * everything that occupies time (blocks + confirmed bookings), returns the sorted
 * list of bookable start instants for a service of the given duration.
 *
 * Kept free of any I/O (Prisma, Date.now()) so it can be unit tested deterministically;
 * schedule.service.ts is the thin I/O wrapper that fetches the inputs from the DB.
 */
export function computeFreeSlots(params: ComputeFreeSlotsParams): Date[] {
  const shifts = params.workingHours.filter((w) => w.weekday === params.weekday);
  if (shifts.length === 0) return [];

  const busy = [...params.blocks, ...params.bookings];
  const earliestAllowed = new Date(params.now.getTime() + params.minNoticeMin * 60_000);

  const slots: Date[] = [];
  for (const shift of shifts) {
    for (let m = shift.startMin; m + params.serviceDurationMin <= shift.endMin; m += params.slotStepMin) {
      const slotStart = shopWallTimeToUtc(params.dateKey, m);
      if (slotStart < earliestAllowed) continue;
      const slotEnd = new Date(slotStart.getTime() + params.serviceDurationMin * 60_000);
      const overlaps = busy.some((b) => intervalsOverlap(slotStart, slotEnd, b.startAt, b.endAt));
      if (!overlaps) slots.push(slotStart);
    }
  }

  slots.sort((a, b) => a.getTime() - b.getTime());
  return slots;
}
