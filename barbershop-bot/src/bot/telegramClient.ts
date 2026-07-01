import { Telegram } from 'telegraf';
import { env } from '../config/env';

/**
 * Standalone Telegram API client (not the full Telegraf bot with handlers).
 * Used by services/jobs that need to *send* messages (notifications, reminders)
 * without importing bot.ts — keeps services free of any dependency on the handler
 * wiring, which avoids a circular-import between bot.ts -> handlers -> services -> bot.
 */
export const telegram = new Telegram(env.BOT_TOKEN);
