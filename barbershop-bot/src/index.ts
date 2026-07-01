import { bot } from './bot/bot';
import { prisma } from './prisma/client';
import { logger } from './utils/logger';
import { startScheduledJobs } from './jobs/scheduler';

async function main(): Promise<void> {
  await prisma.$connect();
  logger.info('Database connected');

  startScheduledJobs();

  await bot.launch();
  logger.info('Bot started (long polling)');
}

main().catch((err) => {
  logger.error({ err }, 'Fatal error during startup');
  process.exit(1);
});

async function shutdown(signal: string): Promise<void> {
  logger.info(`Received ${signal}, shutting down...`);
  try {
    bot.stop(signal);
  } catch (err) {
    logger.warn({ err }, 'Error while stopping bot');
  }
  await prisma.$disconnect();
  process.exit(0);
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
