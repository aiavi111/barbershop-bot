import { Role } from '@prisma/client';
import type { BotContext } from '../types';
import { getBarberByUserId } from '../../services/barber.service';

/**
 * Runs after authMiddleware on every update. Resolves and attaches the Barber record
 * for BARBER-role users so handlers don't each have to look it up separately.
 */
export async function attachBarberMiddleware(ctx: BotContext, next: () => Promise<void>): Promise<void> {
  if (ctx.dbUser?.role === Role.BARBER) {
    ctx.barber = await getBarberByUserId(ctx.dbUser.id);
  } else {
    ctx.barber = null;
  }
  return next();
}
