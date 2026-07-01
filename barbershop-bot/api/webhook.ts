import { bot } from '../src/bot/bot';
import { env } from '../src/config/env';
import { logger } from '../src/utils/logger';

/**
 * Telegram webhook endpoint for the Vercel deployment mode.
 *
 * Long polling (bot.launch(), src/index.ts) needs a persistent process, which Vercel's
 * serverless functions don't provide. This route does the same job event-driven:
 * Telegram POSTs each update here directly instead of us pulling updates in a loop.
 *
 * `bot` is imported from src/bot/bot.ts, which only configures Telegraf (middleware +
 * scenes + handlers) and never calls .launch() itself.
 *
 * Typed loosely (req/res: any) on purpose: these are Vercel's Node.js request/response
 * objects. Adding @vercel/node purely for types wasn't worth a new dependency here.
 */
export default async function handler(req: any, res: any): Promise<void> {
  if (req.method !== 'POST') {
    res.status(200).send('Barbershop bot webhook is alive.');
    return;
  }

if (env.TELEGRAM_WEBHOOK_SECRET) {
  const provided = req.headers['x-telegram-bot-api-secret-token'];
  if (provided !== env.TELEGRAM_WEBHOOK_SECRET) {
    res.status(401).json({ ok: false, error: 'invalid secret token' });
    return;
  }
}

try {
  await bot.handleUpdate(req.body);
} catch (err) {
  logger.error({ err }, 'Error while handling Telegram update via webhook');
}

res.status(200).json({ ok: true });
}
