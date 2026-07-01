import { Prisma, BookingStatus, CreatedBy } from '@prisma/client';
import { prisma } from '../prisma/client';
import { SlotTakenError, SlotUnavailableError, NotFoundError } from '../utils/errors';
import { displayName } from './user.service';

export const bookingInclude = {
  client: true,
  barber: { include: { user: true } },
  service: true,
} satisfies Prisma.BookingInclude;

export type FullBooking = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

export interface CreateBookingParams {
  clientId?: string;
  clientNameManual?: string;
  clientPhoneManual?: string;
  barberId: string;
  serviceId: string;
  startAt: Date;
  endAt: Date;
  price: number;
  createdBy: CreatedBy;
}

/**
 * The single write-path for creating a booking. Race-safety against double-booking is
 * enforced here, not at the DB-constraint level, because "unique per slot" only needs
 * to hold among CONFIRMED rows (a cancelled booking must free the slot again) — Postgres
 * partial unique indexes aren't expressible in Prisma's schema DSL, so instead we take a
 * Postgres advisory lock scoped to (barberId, startAt) for the duration of the
 * transaction, then re-check for overlaps before inserting. Whoever gets the lock first
 * wins; the loser sees the just-committed row and gets SlotTakenError.
 */
export async function createBooking(params: CreateBookingParams): Promise<FullBooking> {
  const lockKey = `${params.barberId}:${params.startAt.toISOString()}`;

  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}::text))`;

      const overlappingBooking = await tx.booking.findFirst({
        where: {
          barberId: params.barberId,
          status: BookingStatus.CONFIRMED,
          startAt: { lt: params.endAt },
          endAt: { gt: params.startAt },
        },
      });
      if (overlappingBooking) throw new SlotTakenError();

      const overlappingBlock = await tx.timeBlock.findFirst({
        where: { barberId: params.barberId, startAt: { lt: params.endAt }, endAt: { gt: params.startAt } },
      });
      if (overlappingBlock) throw new SlotUnavailableError();

      return tx.booking.create({
        data: {
          clientId: params.clientId,
          clientNameManual: params.clientNameManual,
          clientPhoneManual: params.clientPhoneManual,
          barberId: params.barberId,
          serviceId: params.serviceId,
          startAt: params.startAt,
          endAt: params.endAt,
          priceSnapshot: params.price,
          createdBy: params.createdBy,
        },
        include: bookingInclude,
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

/** Same race-protection pattern as createBooking, applied to moving an existing booking. */
export async function rescheduleBooking(bookingId: string, newStartAt: Date, newEndAt: Date): Promise<FullBooking> {
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.booking.findUnique({ where: { id: bookingId } });
      if (!existing) throw new NotFoundError('Booking');

      const lockKey = `${existing.barberId}:${newStartAt.toISOString()}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}::text))`;

      const overlappingBooking = await tx.booking.findFirst({
        where: {
          id: { not: bookingId },
          barberId: existing.barberId,
          status: BookingStatus.CONFIRMED,
          startAt: { lt: newEndAt },
          endAt: { gt: newStartAt },
        },
      });
      if (overlappingBooking) throw new SlotTakenError();

      const overlappingBlock = await tx.timeBlock.findFirst({
        where: { barberId: existing.barberId, startAt: { lt: newEndAt }, endAt: { gt: newStartAt } },
      });
      if (overlappingBlock) throw new SlotUnavailableError();

      return tx.booking.update({
        where: { id: bookingId },
        data: {
          startAt: newStartAt,
          endAt: newEndAt,
          // time changed — every reminder needs to be re-armed.
          clientReminded24h: false,
          clientReminded2h: false,
          clientReminded30m: false,
          barberReminded24h: false,
          barberReminded1h: false,
        },
        include: bookingInclude,
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function cancelBooking(bookingId: string, reason?: string): Promise<FullBooking> {
  return prisma.booking.update({
    where: { id: bookingId },
    data: { status: BookingStatus.CANCELLED, cancelledAt: new Date(), cancelReason: reason },
    include: bookingInclude,
  });
}

export function getBookingById(id: string) {
  return prisma.booking.findUnique({ where: { id }, include: bookingInclude });
}

export function listUpcomingBookingsForClient(clientId: string) {
  return prisma.booking.findMany({
    where: { clientId, status: BookingStatus.CONFIRMED, startAt: { gte: new Date() } },
    include: bookingInclude,
    orderBy: { startAt: 'asc' },
  });
}

export function listUpcomingBookingsForBarber(barberId: string) {
  return prisma.booking.findMany({
    where: { barberId, status: BookingStatus.CONFIRMED, startAt: { gte: new Date() } },
    include: bookingInclude,
    orderBy: { startAt: 'asc' },
  });
}

export function listTodayBookingsForBarber(barberId: string, dayStart: Date, dayEnd: Date) {
  return prisma.booking.findMany({
    where: { barberId, status: BookingStatus.CONFIRMED, startAt: { gte: dayStart, lt: dayEnd } },
    include: bookingInclude,
    orderBy: { startAt: 'asc' },
  });
}

export function listBookingsOverlapping(barberId: string, startAt: Date, endAt: Date) {
  return prisma.booking.findMany({
    where: {
      barberId,
      status: BookingStatus.CONFIRMED,
      startAt: { lt: endAt },
      endAt: { gt: startAt },
    },
    include: bookingInclude,
    orderBy: { startAt: 'asc' },
  });
}

export function listAllUpcomingBookings() {
  return prisma.booking.findMany({
    where: { status: BookingStatus.CONFIRMED, startAt: { gte: new Date() } },
    include: bookingInclude,
    orderBy: { startAt: 'asc' },
  });
}

/** Name to show a barber/admin for a booking's client — real users vs. admin-manual entries. */
export function clientNameOf(b: Pick<FullBooking, 'client' | 'clientNameManual'>): string {
  return b.client ? displayName(b.client) : (b.clientNameManual ?? 'Клиент');
}
