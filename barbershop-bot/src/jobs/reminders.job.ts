import { BookingStatus } from '@prisma/client';
import { prisma } from '../prisma/client';
import { logger } from '../utils/logger';
import { bookingInclude } from '../services/booking.service';
import { sendClientReminder, sendBarberReminder } from '../services/notification.service';

/**
 * Client and barber reminders run on DIFFERENT schedules (24h/2h/30m vs 24h/1h), so a
 * booking made only, say, 90 minutes before its start must NOT fire the "24 hours"
 * reminder text — the `gt` lower bound on each window keeps it exclusive to the next
 * tighter window instead. Windows are threshold-crossing rather than narrow timing
 * slices, so a booking passes through each applicable one exactly once regardless of
 * cron drift, and the `remindedXxx` flags make every send idempotent.
 */

async function runClientReminders(now: Date): Promise<void> {
  const in24h = new Date(now.getTime() + 24 * 60 * 60_000);
  const in3h = new Date(now.getTime() + 3 * 60 * 60_000);
  const in2h = new Date(now.getTime() + 2 * 60 * 60_000);
  const in35m = new Date(now.getTime() + 35 * 60_000);
  const in30m = new Date(now.getTime() + 30 * 60_000);

  const due24h = await prisma.booking.findMany({
    where: { status: BookingStatus.CONFIRMED, clientReminded24h: false, startAt: { lte: in24h, gt: in3h } },
    include: bookingInclude,
  });
  for (const b of due24h) {
    await sendClientReminder(b, '24h');
    await prisma.booking.update({ where: { id: b.id }, data: { clientReminded24h: true } });
  }

  const due2h = await prisma.booking.findMany({
    where: { status: BookingStatus.CONFIRMED, clientReminded2h: false, startAt: { lte: in2h, gt: in35m } },
    include: bookingInclude,
  });
  for (const b of due2h) {
    await sendClientReminder(b, '2h');
    await prisma.booking.update({ where: { id: b.id }, data: { clientReminded2h: true } });
  }

  const due30m = await prisma.booking.findMany({
    where: { status: BookingStatus.CONFIRMED, clientReminded30m: false, startAt: { lte: in30m, gte: now } },
    include: bookingInclude,
  });
  for (const b of due30m) {
    await sendClientReminder(b, '30m');
    await prisma.booking.update({ where: { id: b.id }, data: { clientReminded30m: true } });
  }
}

async function runBarberReminders(now: Date): Promise<void> {
  const in24h = new Date(now.getTime() + 24 * 60 * 60_000);
  const in90m = new Date(now.getTime() + 90 * 60_000);
  const in1h = new Date(now.getTime() + 60 * 60_000);

  const due24h = await prisma.booking.findMany({
    where: { status: BookingStatus.CONFIRMED, barberReminded24h: false, startAt: { lte: in24h, gt: in90m } },
    include: bookingInclude,
  });
  for (const b of due24h) {
    await sendBarberReminder(b, '24h');
    await prisma.booking.update({ where: { id: b.id }, data: { barberReminded24h: true } });
  }

  const due1h = await prisma.booking.findMany({
    where: { status: BookingStatus.CONFIRMED, barberReminded1h: false, startAt: { lte: in1h, gte: now } },
    include: bookingInclude,
  });
  for (const b of due1h) {
    await sendBarberReminder(b, '1h');
    await prisma.booking.update({ where: { id: b.id }, data: { barberReminded1h: true } });
  }
}

export async function runReminderSweep(): Promise<void> {
  const now = new Date();
  try {
    await runClientReminders(now);
  } catch (err) {
    logger.error({ err }, 'Client reminder sweep failed');
  }
  try {
    await runBarberReminders(now);
  } catch (err) {
    logger.error({ err }, 'Barber reminder sweep failed');
  }
}
