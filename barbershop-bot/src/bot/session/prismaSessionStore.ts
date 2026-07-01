import type { Scenes } from 'telegraf';
import { prisma } from '../../prisma/client';
import { logger } from '../../utils/logger';
import type { WizardSessionData } from '../types';

/**
 * Telegraf's `session()` middleware persists `ctx.session` as a whole, which for a
 * WizardContext is `{ __scenes?: WizardSessionData }` (see telegraf's
 * scenes/context.d.ts SceneSession<D>) — NOT our WizardSessionData directly. The store
 * must speak in terms of that wrapper shape.
 */
type StoredSession = Scenes.WizardSession<WizardSessionData>;

/**
 * Persists Telegraf session/FSM state in Postgres (BotSession table) instead of memory,
 * so in-progress wizards (booking, closing time, etc.) survive bot restarts/deploys.
 * Matches Telegraf's `SessionStore<T>` interface expected by the `session()` middleware.
 */
export function createPrismaSessionStore() {
  return {
    async get(key: string): Promise<StoredSession | undefined> {
      try {
        const row = await prisma.botSession.findUnique({ where: { key } });
        return (row?.data as StoredSession | undefined) ?? undefined;
      } catch (err) {
        logger.error({ err, key }, 'session store: get failed');
        return undefined;
      }
    },
    async set(key: string, value: StoredSession): Promise<void> {
      try {
        // Round-trip through JSON to guarantee the value is plain-serializable
        // (defensive: nothing here should ever contain Date/BigInt, but scenes evolve).
        const data = JSON.parse(JSON.stringify(value ?? {}));
        await prisma.botSession.upsert({
          where: { key },
          create: { key, data },
          update: { data },
        });
      } catch (err) {
        logger.error({ err, key }, 'session store: set failed');
      }
    },
    async delete(key: string): Promise<void> {
      try {
        await prisma.botSession.deleteMany({ where: { key } });
      } catch (err) {
        logger.error({ err, key }, 'session store: delete failed');
      }
    },
  };
}
