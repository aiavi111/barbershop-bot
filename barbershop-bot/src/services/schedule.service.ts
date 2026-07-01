import { BookingStatus } from '@prisma/client';
import { prisma } from '../prisma/client';
import { env } from '../config/env';
import { computeFreeSlots } from './schedule.logic';
import { dayBoundsUtc, weekdayOfKey } from '../utils/datetime';

/**
 * I/O wrapper around schedule.logic.ts's pure computeFreeSlots: fetches the barber's
 * shifts, blocks and confirmed bookings for the day and hands them to the pure function.
 */
export async function getFreeSlots(barberId: string, dateKey: string, serviceDurationMin: number): Promise<Date[]> {
  const { start, end } = dayBoundsUtc(dateKey);
  const weekday = weekdayOfKey(dateKey);

  const [workingHours, blocks, bookings] = await Promise.all([
    prisma.workingHour.findMany({ where: { barberId } }),
    prisma.timeBlock.findMany({
      where: { barberId, startAt: { lt: end }, endAt: { gt: start } },
      select: { startAt: true, endAt: true },
    }),
    prisma.booking.findMany({
      where: { barberId, status: BookingStatus.CONFIRMED, startAt: { lt: end }, endAt: { gt: start } },
      select: { startAt: true, endAt: true },
    }),
  ]);

  return computeFreeSlots({
    dateKey,
    weekday,
    workingHours,
    blocks,
    bookings,
    serviceDurationMin,
    slotStepMin: env.SLOT_STEP_MINUTES,
    now: new Date(),
    minNoticeMin: env.BOOKING_MIN_NOTICE_MINUTES,
  });
}

/** Quick pre-check (not the race-safety guarantee — see booking.service.ts createBooking). */
export async function isSlotStillFree(barberId: string, startAt: Date, endAt: Date): Promise<boolean> {
  const [block, booking] = await Promise.all([
    prisma.timeBlock.findFirst({ where: { barberId, startAt: { lt: endAt }, endAt: { gt: startAt } } }),
    prisma.booking.findFirst({
      where: { barberId, status: BookingStatus.CONFIRMED, startAt: { lt: endAt }, endAt: { gt: startAt } },
    }),
  ]);
  return !block && !booking;
}
