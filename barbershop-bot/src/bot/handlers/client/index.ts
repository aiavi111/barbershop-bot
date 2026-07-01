import type { Telegraf } from 'telegraf';
import type { BotContext } from '../../types';
import { registerBookingEntryHandler } from './bookingEntry.handler';
import { registerMyBookingsHandlers } from './myBookings.handler';
import { registerBarbersListHandler } from './barbersList.handler';
import { registerServicesListHandler } from './servicesList.handler';
import { registerContactsHandler } from './contacts.handler';
import { registerReviewHandlers } from './review.handler';

export function registerClientHandlers(bot: Telegraf<BotContext>): void {
  registerBookingEntryHandler(bot);
  registerMyBookingsHandlers(bot);
  registerBarbersListHandler(bot);
  registerServicesListHandler(bot);
  registerContactsHandler(bot);
  registerReviewHandlers(bot);
}
