import { Telegraf, session } from 'telegraf';
import { env } from '../config/env';
import type { BotContext, WizardSessionData } from './types';
import { authMiddleware } from './middlewares/auth.middleware';
import { attachBarberMiddleware } from './middlewares/barber.middleware';
import { handleUnexpectedError } from './middlewares/errorHandler.middleware';
import { createPrismaSessionStore } from './session/prismaSessionStore';
import { stage } from './stage';
import { registerStartHandler } from './handlers/start.handler';
import { registerClientHandlers } from './handlers/client';
import { registerBarberHandlers } from './handlers/barber';
import { registerAdminHandlers } from './handlers/admin';
import { msg } from '../constants/messages';

export const bot = new Telegraf<BotContext>(env.BOT_TOKEN);

// Identity first ...
bot.use(authMiddleware);
bot.use(attachBarberMiddleware);

// ... then FSM plumbing (default getSessionKey is `${from.id}:${chat.id}`, which keeps
// a barber/admin's private-chat wizards isolated from anything happening in the group).
bot.use(session<BotContext['session'], BotContext>({ store: createPrismaSessionStore() }));
bot.use(stage.middleware());

// ... then the actual feature handlers, role by role.
registerStartHandler(bot);
registerClientHandlers(bot);
registerBarberHandlers(bot);
registerAdminHandlers(bot);

// Anything left unhandled (no active scene, no matching hears/action/command) falls here.
bot.on('text', async (ctx) => {
  await ctx.reply(msg.common.unknownCommand);
});

bot.catch(async (err, ctx) => {
  await handleUnexpectedError(err, ctx as BotContext);
});
