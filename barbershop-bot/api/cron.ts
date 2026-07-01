import { runReminderSweep } from '../src/jobs/reminders.job';
import { runReviewRequestSweep } from '../src/jobs/reviewRequests.job';
import { env } from '../src/config/env';
import { logger } from '../src/utils/logger';

/**
 * Replaces src/jobs/scheduler.ts (node-cron, in-process, every minute) for the Vercel
 * deployment mode, where there is no persistent process to run node-cron in at all.
 *
 * Vercel's own native Cron Jobs feature is NOT used here: on the Hobby (free) plan it
 * can only run once per day with up to ~1h of jitter, too coarse for the required
 * 24h/2h/30m client and 24h/1h barber reminder windows. Instead an external scheduler
 * (e.g. cron-job.org) should hit this URL once a minute.
 *
 * Protected by CRON_SECRET so this public URL can't be spammed by strangers.
 */
export default async function handler(req: any, res: any): Promise<void> {
  if (env.CRON_SECRET) {
    const provided = req.headers['x-cron-secret'] ?? req.query?.secret;
    if (provided !== env.CRON_SECRET) {
      res.status(401).json({ ok: false, error: 'invalid cron secret' });
      return;
    }
  }

try {
  await runReminderSweep();
  await runReviewRequestSweep();
  res.status(200).json({ ok: true, ranAt: new Date().toISOString() });
} catch (err) {
  logger.error({ err }, 'Cron sweep failed');
  res.status(500).json({ ok: false });
}
}
