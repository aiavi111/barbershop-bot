import { prisma } from '../prisma/client';

export async function createReview(bookingId: string, clientId: string, rating: number, comment?: string) {
  return prisma.review.create({
    data: { bookingId, clientId, rating, comment },
  });
}

export function hasReview(bookingId: string) {
  return prisma.review.findUnique({ where: { bookingId } });
}
