import { Markup, type Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole, requireRegisteredClient } from '../../middlewares/role.middleware';
import { CLIENT_MENU } from '../../../constants/buttons';
import { CB, buildCB } from '../../../constants/callbacks';
import { msg } from '../../../constants/messages';
import { listActiveBarbers } from '../../../services/barber.service';

export function registerBarbersListHandler(bot: Telegraf<BotContext>): void {
  bot.hears(CLIENT_MENU.BARBERS, requireRole(Role.CLIENT), requireRegisteredClient(), async (ctx) => {
    const barbers = await listActiveBarbers();
    if (!barbers.length) {
      await ctx.reply(msg.client.barbersEmpty);
      return;
    }
    const rows = barbers.map((b) => [
      Markup.button.callback(`✂️ Записаться к ${b.displayName}`, buildCB(CB.BOOK_FROM_BARBER, b.id)),
    ]);
    await ctx.reply(msg.client.barbersHeader, Markup.inlineKeyboard(rows));
  });

  bot.action(/^bfb:(.+)$/, requireRole(Role.CLIENT), requireRegisteredClient(), async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.scene.enter('booking', { entryPoint: 'FROM_BARBER', barberId: ctx.match[1] });
  });
}
