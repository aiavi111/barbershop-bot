import { Markup, type Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole } from '../../middlewares/role.middleware';
import { ADMIN_MENU } from '../../../constants/buttons';
import { CB, buildCB } from '../../../constants/callbacks';
import { msg } from '../../../constants/messages';
import { listAllServices, getServiceById, deactivateService, reactivateService } from '../../../services/catalog.service';
import { formatPrice, formatDuration } from '../../../utils/format';

const BACK_TO_LIST = 'asl';

async function renderList(ctx: BotContext, edit: boolean): Promise<void> {
  const services = await listAllServices();
  const rows = services.map((s) => [
    Markup.button.callback(`${s.isActive ? '' : '🚫 '}${s.name} — ${formatPrice(s.price)}`, buildCB(CB.ADMIN_SVC_VIEW, s.id)),
  ]);
  rows.push([Markup.button.callback('➕ Добавить услугу', CB.ADMIN_SVC_ADD)]);
  const text = services.length ? msg.admin.servicesHeader : msg.admin.servicesEmpty;
  const keyboard = Markup.inlineKeyboard(rows);

  if (edit) {
    try {
      await ctx.editMessageText(text, keyboard);
      return;
    } catch {
      /* fall through */
    }
  }
  await ctx.reply(text, keyboard);
}

async function renderDetail(ctx: BotContext, serviceId: string): Promise<void> {
  const service = await getServiceById(serviceId);
  if (!service) {
    await ctx.editMessageText(msg.common.error);
    return;
  }
  const status = service.isActive ? '✅ активна' : '🚫 скрыта';
  const text = `💈 <b>${service.name}</b>\n💰 ${formatPrice(service.price)}\n⏱ ${formatDuration(service.durationMin)}\nСтатус: ${status}`;
  const rows = [
    [Markup.button.callback('✏️ Изменить', buildCB(CB.ADMIN_SVC_EDIT, serviceId))],
    [
      service.isActive
        ? Markup.button.callback('🚫 Скрыть', buildCB(CB.ADMIN_SVC_DEACTIVATE, serviceId))
        : Markup.button.callback('✅ Показать', buildCB(CB.ADMIN_SVC_REACTIVATE, serviceId)),
    ],
    [Markup.button.callback('◀️ Назад', BACK_TO_LIST)],
  ];
  await ctx.editMessageText(text, { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) });
}

export function registerServicesHandlers(bot: Telegraf<BotContext>): void {
  bot.hears(ADMIN_MENU.SERVICES, requireRole(Role.ADMIN), async (ctx) => {
    await renderList(ctx, false);
  });

  bot.action(CB.ADMIN_SVC_ADD, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.scene.enter('adminService', { mode: 'ADD' });
  });

  bot.action(BACK_TO_LIST, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await renderList(ctx, true);
  });

  bot.action(/^asv:(.+)$/, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await renderDetail(ctx, ctx.match[1]);
  });

  bot.action(/^ase:(.+)$/, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.scene.enter('adminService', { mode: 'EDIT', serviceId: ctx.match[1] });
  });

  bot.action(/^asd:(.+)$/, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await deactivateService(ctx.match[1]);
    await renderDetail(ctx, ctx.match[1]);
  });

  bot.action(/^asr:(.+)$/, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await reactivateService(ctx.match[1]);
    await renderDetail(ctx, ctx.match[1]);
  });
}
