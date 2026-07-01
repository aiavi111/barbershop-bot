import { Markup, type Telegraf } from 'telegraf';
import { Role, BlockType } from '@prisma/client';
import type { BotContext } from '../../types';
import { requireRole } from '../../middlewares/role.middleware';
import { BARBER_MENU } from '../../../constants/buttons';
import { CB, buildCB } from '../../../constants/callbacks';
import { yesNoKeyboard } from '../../keyboards/common.keyboards';
import { msg } from '../../../constants/messages';
import { listFutureTimeBlocks, removeTimeBlock, getTimeBlockById } from '../../../services/barber.service';
import { formatDateHuman, formatTime } from '../../../utils/datetime';

function blockLabel(b: { startAt: Date; endAt: Date; type: BlockType }): string {
  if (b.type === BlockType.VACATION) {
    const lastDay = new Date(b.endAt.getTime() - 1);
    return `🌴 ${formatDateHuman(b.startAt)} — ${formatDateHuman(lastDay)}`;
  }
  const sameDay = formatDateHuman(b.startAt) === formatDateHuman(b.endAt);
  return sameDay
    ? `🚫 ${formatDateHuman(b.startAt)} ${formatTime(b.startAt)}–${formatTime(b.endAt)}`
    : `🚫 ${formatDateHuman(b.startAt)} – ${formatDateHuman(b.endAt)}`;
}

async function renderList(ctx: BotContext, edit: boolean): Promise<void> {
  const blocks = await listFutureTimeBlocks(ctx.barber!.id);
  if (!blocks.length) {
    if (edit) {
      try {
        await ctx.editMessageText(msg.barber.freeTimeEmpty);
        return;
      } catch {
        /* fall through */
      }
    }
    await ctx.reply(msg.barber.freeTimeEmpty);
    return;
  }
  const rows = blocks.map((b) => [Markup.button.callback(blockLabel(b), buildCB(CB.FREE_BLOCK, b.id))]);
  const keyboard = Markup.inlineKeyboard(rows);
  if (edit) {
    try {
      await ctx.editMessageText(msg.barber.freeTimeHeader, keyboard);
      return;
    } catch {
      /* fall through */
    }
  }
  await ctx.reply(msg.barber.freeTimeHeader, keyboard);
}

export function registerFreeTimeHandler(bot: Telegraf<BotContext>): void {
  bot.hears(BARBER_MENU.FREE_TIME, requireRole(Role.BARBER), async (ctx) => {
    if (!ctx.barber) {
      await ctx.reply(msg.common.error);
      return;
    }
    await renderList(ctx, false);
  });

  bot.action(/^fbl:(.+)$/, requireRole(Role.BARBER), async (ctx) => {
    await ctx.answerCbQuery();
    const id = ctx.match[1];
    await ctx.editMessageText(
      'Освободить этот период?',
      yesNoKeyboard(buildCB(CB.FREE_BLOCK_YES, id), buildCB(CB.FREE_BLOCK_NO, id)),
    );
  });

  bot.action(/^fbly:(.+)$/, requireRole(Role.BARBER), async (ctx) => {
    await ctx.answerCbQuery();
    const id = ctx.match[1];
    const block = await getTimeBlockById(id);
    if (!block || block.barberId !== ctx.barber?.id) {
      await ctx.editMessageText(msg.common.error);
      return;
    }
    await removeTimeBlock(id);
    await ctx.editMessageText(msg.barber.freeTimeDone);
  });

  bot.action(/^fbln:(.+)$/, requireRole(Role.BARBER), async (ctx) => {
    await ctx.answerCbQuery();
    await renderList(ctx, true);
  });
}
