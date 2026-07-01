import cron from 'node-cron';
import { logger } from '../utils/logger';
import { runReminderSweep } from './reminders.job';
import { runReviewRequestSweep } from './reviewRequests.job';

let started = false;

/** Wires up all recurring background jobs. Safe to call once at bootstrap. */
export function startScheduledJobs(): void {
  if (started) return;
  started = true;

  cron.schedule('* * * * *', () => {
    runReminderSweep().catch((err) => logger.error({ err }, 'Reminder sweep crashed'));
  });

  cron.schedule('*/5 * * * *', () => {
    runReviewRequestSweep().catch((err) => logger.error({ err }, 'Review request sweep crashed'));
  });

  logger.info('Scheduled jobs started: reminders every minute, review requests every 5 minutes');
}
