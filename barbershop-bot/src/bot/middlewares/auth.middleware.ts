import { Role } from '@prisma/client';
import { prisma } from '../../prisma/client';
import { env } from '../../config/env';
import type { BotContext } from '../types';

/**
 * Runs on every update. Loads (or upgrades) the DB user for ctx.from and attaches it as
 * ctx.dbUser. Telegram IDs listed in ADMIN_TELEGRAM_IDS always get/keep the ADMIN role —
 * this is the single source of truth for "who is an admin", configured purely via .env.
 */
export async function authMiddleware(ctx: BotContext, next: () => Promise<void>): Promise<void> {
  if (!ctx.from) {
    ctx.dbUser = null;
    return next();
  }

  const telegramId = BigInt(ctx.from.id);
  let user = await prisma.user.findUnique({ where: { telegramId } });
  const shouldBeAdmin = env.adminTelegramIds.includes(telegramId);

  if (shouldBeAdmin && (!user || user.role !== Role.ADMIN)) {
    user = await prisma.user.upsert({
      where: { telegramId },
      create: {
        telegramId,
        username: ctx.from.username ?? null,
        firstName: ctx.from.first_name || 'Admin',
        lastName: ctx.from.last_name ?? null,
        role: Role.ADMIN,
      },
      update: {
        role: Role.ADMIN,
        username: ctx.from.username ?? undefined,
      },
    });
  } else if (user && (ctx.from.username ?? null) !== user.username) {
    // Keep username reasonably fresh — admin's "add barber by @username" lookup depends on it.
    user = await prisma.user.update({
      where: { telegramId },
      data: { username: ctx.from.username ?? null },
    });
  }

  ctx.dbUser = user ?? null;
  return next();
}
