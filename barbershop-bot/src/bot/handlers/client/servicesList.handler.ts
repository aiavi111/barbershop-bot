import { Markup, type Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole, requireRegisteredClient } from '../../middlewares/role.middleware';
import { CLIENT_MENU } from '../../../constants/buttons';
import { CB, buildCB } from '../../../constants/callbacks';
import { msg } from '../../../constants/messages';
import { listActiveServices } from '../../../services/catalog.service';
import { formatDuration } from '../../../utils/format';

export function registerServicesListHandler(bot: Telegraf<BotContext>): void {
  bot.hears(CLIENT_MENU.SERVICES, requireRole(Role.CLIENT), requireRegisteredClient(), async (ctx) => {
    const services = await listActiveServices();
    if (!services.length) {
      await ctx.reply(msg.client.servicesEmpty);
      return;
    }
    const lines = services.map((s) => msg.client.serviceCard(s.name, s.price, formatDuration(s.durationMin))).join('\n\n');
    const rows = services.map((s) => [
      Markup.button.callback(`✂️ Записаться: ${s.name}`, buildCB(CB.BOOK_FROM_SERVICE, s.id)),
    ]);
    await ctx.reply(`${msg.client.servicesHeader}\n\n${lines}`, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard(rows),
    });
  });

  bot.action(/^bfs:(.+)$/, requireRole(Role.CLIENT), requireRegisteredClient(), async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.scene.enter('booking', { entryPoint: 'FROM_SERVICE', serviceId: ctx.match[1] });
  });
}
