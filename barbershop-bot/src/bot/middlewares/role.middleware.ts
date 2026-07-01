import { Role } from '@prisma/client';
import type { BotContext } from '../types';
import { msg } from '../../constants/messages';

/**
 * Gates a handler to specific roles. Unregistered users are treated as CLIENT for
 * routing purposes (they simply haven't finished registration yet).
 * Silently does nothing on mismatch — reply-keyboard buttons differ per role anyway,
 * so a mismatch should be rare; this is defense in depth, not the primary UX guard.
 */
export function requireRole(...roles: Role[]) {
  return async (ctx: BotContext, next: () => Promise<void>): Promise<void> => {
    const role = ctx.dbUser?.role ?? Role.CLIENT;
    if (!roles.includes(role)) return;
    return next();
  };
}

/** Gates a handler to fully-registered clients (has a User row with a phone number). */
export function requireRegisteredClient() {
  return async (ctx: BotContext, next: () => Promise<void>): Promise<void> => {
    if (!ctx.dbUser || !ctx.dbUser.phone) {
      await ctx.reply(msg.common.notRegistered);
      return;
    }
    return next();
  };
}
