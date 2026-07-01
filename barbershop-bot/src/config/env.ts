import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  BOT_TOKEN: z.string().min(1, 'BOT_TOKEN is required'),
  ADMIN_TELEGRAM_IDS: z.string().default(''),
  GROUP_CHAT_ID: z.string().optional().default(''),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  TIMEZONE: z.string().default('Europe/Moscow'),
  SLOT_STEP_MINUTES: z.coerce.number().int().positive().default(30),
  BOOKING_MIN_NOTICE_MINUTES: z.coerce.number().int().nonnegative().default(30),
  BOOKING_MAX_DAYS_AHEAD: z.coerce.number().int().positive().default(30),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('production'),
  LOG_LEVEL: z.string().default('info'),
  CRON_SECRET: z.string().optional(),
  TELEGRAM_WEBHOOK_SECRET: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

function parseAdminIds(csv: string): bigint[] {
  return csv
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => BigInt(s));
}

export const env = {
  ...raw,
  adminTelegramIds: parseAdminIds(raw.ADMIN_TELEGRAM_IDS),
  groupChatIdFromEnv: raw.GROUP_CHAT_ID ? BigInt(raw.GROUP_CHAT_ID) : null,
  isProduction: raw.NODE_ENV === 'production',
};
