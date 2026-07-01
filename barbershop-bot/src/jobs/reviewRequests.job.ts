import { BookingStatus } from '@prisma/client';
import { prisma } from '../prisma/client';
import { logger } from '../utils/logger';
import { bookingInclude } from '../services/booking.service';
import { sendReviewRequest } from '../services/notification.service';

/** Marks past CONFIRMED bookings as COMPLETED and asks the client for a rating (once). */
export async function runReviewRequestSweep(): Promise<void> {
  const now = new Date();
  try {
    const finished = await prisma.booking.findMany({
      where: { status: BookingStatus.CONFIRMED, endAt: { lt: now } },
      include: bookingInclude,
    });

    for (const b of finished) {
      await prisma.booking.update({ where: { id: b.id }, data: { status: BookingStatus.COMPLETED } });
      if (!b.reviewRequested && b.client) {
        await sendReviewRequest(b);
        await prisma.booking.update({ where: { id: b.id }, data: { reviewRequested: true } });
      }
    }
  } catch (err) {
    logger.error({ err }, 'Review request sweep failed');
  }
}
