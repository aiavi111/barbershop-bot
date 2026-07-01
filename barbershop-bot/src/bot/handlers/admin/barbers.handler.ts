import { Markup, type Telegraf } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole } from '../../middlewares/role.middleware';
import { ADMIN_MENU } from '../../../constants/buttons';
import { CB, buildCB } from '../../../constants/callbacks';
import { msg } from '../../../constants/messages';
import { listAllBarbers, getBarberById, deactivateBarber, reactivateBarber } from '../../../services/barber.service';
import { listServicesForBarber } from '../../../services/catalog.service';

const BACK_TO_LIST = 'abl';

async function renderList(ctx: BotContext, edit: boolean): Promise<void> {
  const barbers = await listAllBarbers();
  const rows = barbers.map((b) => [
    Markup.button.callback(`${b.isActive ? '' : '🚫 '}${b.displayName}`, buildCB(CB.ADMIN_BARBER_VIEW, b.id)),
  ]);
  rows.push([Markup.button.callback('➕ Добавить барбера', CB.ADMIN_BARBER_ADD)]);
  const text = barbers.length ? msg.admin.barbersHeader : msg.admin.barbersEmpty;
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

async function renderDetail(ctx: BotContext, barberId: string): Promise<void> {
  const barber = await getBarberById(barberId);
  if (!barber) {
    await ctx.editMessageText(msg.common.error);
    return;
  }
  const services = await listServicesForBarber(barberId);
  const serviceNames = services.map((s) => s.name).join(', ') || '—';
  const status = barber.isActive ? '✅ активен' : '🚫 скрыт';
  const text = `👤 <b>${barber.displayName}</b>\nСтатус: ${status}\n💈 Услуги: ${serviceNames}`;

  const rows = [
    [Markup.button.callback('✏️ Изменить имя', buildCB(CB.ADMIN_BARBER_EDIT_NAME, barberId))],
    [Markup.button.callback('📆 График', buildCB(CB.ADMIN_BARBER_EDIT_SCHEDULE, barberId))],
    [
      barber.isActive
        ? Markup.button.callback('🚫 Скрыть', buildCB(CB.ADMIN_BARBER_DEACTIVATE, barberId))
        : Markup.button.callback('✅ Показать', buildCB(CB.ADMIN_BARBER_REACTIVATE, barberId)),
    ],
    [Markup.button.callback('◀️ Назад', BACK_TO_LIST)],
  ];
  await ctx.editMessageText(text, { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) });
}

export function registerBarbersHandlers(bot: Telegraf<BotContext>): void {
  bot.hears(ADMIN_MENU.BARBERS, requireRole(Role.ADMIN), async (ctx) => {
    await renderList(ctx, false);
  });

  bot.action(CB.ADMIN_BARBER_ADD, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.scene.enter('adminBarberAdd');
  });

  bot.action(BACK_TO_LIST, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await renderList(ctx, true);
  });

  bot.action(/^abv:(.+)$/, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await renderDetail(ctx, ctx.match[1]);
  });

  bot.action(/^aben:(.+)$/, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    const barberId = ctx.match[1];
    await ctx.scene.enter('textPrompt', { intent: 'BARBER_NAME', barberId, promptText: msg.admin.barberEditAskName });
  });

  bot.action(/^abes:(.+)$/, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.scene.enter('adminBarberSchedule', { barberId: ctx.match[1] });
  });

  bot.action(/^abd:(.+)$/, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await deactivateBarber(ctx.match[1]);
    await renderDetail(ctx, ctx.match[1]);
  });

  bot.action(/^abr:(.+)$/, requireRole(Role.ADMIN), async (ctx) => {
    await ctx.answerCbQuery();
    await reactivateBarber(ctx.match[1]);
    await renderDetail(ctx, ctx.match[1]);
  });
}
