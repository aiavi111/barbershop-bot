import { Markup, Scenes } from 'telegraf';
import { Role } from '@prisma/client';
import type { BotContext } from '../types';
import type { AdminBarberAddDraft } from '../../types';
import { sceneEscapeHatches, showStep, getCallbackData, getMessageText } from './common/sceneHelpers';
import { cancelOnlyKeyboard, confirmCancelKeyboard } from '../keyboards/common.keyboards';
import { CB, buildCB, parseCB } from '../../constants/callbacks';
import { msg } from '../../constants/messages';
import { findUserByUsername } from '../../services/user.service';
import { createBarberFromUser } from '../../services/barber.service';
import { listActiveServices } from '../../services/catalog.service';

async function renderUsername(ctx: BotContext, draft: AdminBarberAddDraft, header?: string) {
  const text = header ? `${header}\n\n${msg.admin.barberAddAskUsername}` : msg.admin.barberAddAskUsername;
  await showStep(ctx, draft, text, cancelOnlyKeyboard());
}

async function renderDisplayName(ctx: BotContext, draft: AdminBarberAddDraft) {
  await showStep(ctx, draft, msg.admin.barberAddAskDisplayName, cancelOnlyKeyboard());
}

async function renderServices(ctx: BotContext, draft: AdminBarberAddDraft) {
  const services = await listActiveServices();
  const rows = services.map((s) => [
    Markup.button.callback(
      `${draft.selectedServiceIds.includes(s.id) ? '✅' : '⬜'} ${s.name}`,
      buildCB(CB.ADMIN_BARBER_TOGGLE_SVC, s.id),
    ),
  ]);
  rows.push([Markup.button.callback('✅ Готово', CB.CONFIRM)]);
  rows.push([Markup.button.callback('❌ Отмена', CB.CANCEL)]);
  await showStep(ctx, draft, msg.admin.barberAddChooseServices, Markup.inlineKeyboard(rows));
}

async function renderConfirm(ctx: BotContext, draft: AdminBarberAddDraft) {
  const services = await listActiveServices();
  const names = services.filter((s) => draft.selectedServiceIds.includes(s.id)).map((s) => s.name);
  const text = `👤 @${draft.username}\n📛 ${draft.displayName}\n💈 ${names.join(', ') || '—'}\n\nВсё верно?`;
  await showStep(ctx, draft, text, confirmCancelKeyboard());
}

export const adminBarberAddScene = new Scenes.WizardScene<BotContext>(
  'adminBarberAdd',

  async (ctx) => {
    const draft: AdminBarberAddDraft = { stage: 'USERNAME', selectedServiceIds: [] };
    ctx.scene.session.adminBarberAddDraft = draft;
    ctx.wizard.next();
    await renderUsername(ctx, draft);
  },

  async (ctx) => {
    const draft = ctx.scene.session.adminBarberAddDraft;
    if (!draft) {
      await ctx.scene.leave();
      return;
    }

    const data = getCallbackData(ctx);

    if (data === CB.CANCEL) {
      await ctx.answerCbQuery();
      await ctx.editMessageText(msg.common.cancelled);
      await ctx.scene.leave();
      return;
    }

    if (draft.stage === 'USERNAME') {
      const text = getMessageText(ctx)?.trim();
      if (!text) return;
      const found = await findUserByUsername(text);
      if (!found) {
        await renderUsername(ctx, draft, msg.admin.barberNotFoundByUsername);
        return;
      }
      if (found.role !== Role.CLIENT) {
        await renderUsername(ctx, draft, msg.admin.barberAlreadyExists);
        return;
      }
      draft.username = text.replace(/^@/, '');
      draft.foundUserId = found.id;
      draft.stage = 'DISPLAY_NAME';
      await renderDisplayName(ctx, draft);
      return;
    }

    if (draft.stage === 'DISPLAY_NAME') {
      const text = getMessageText(ctx)?.trim();
      if (!text) return;
      draft.displayName = text;
      draft.stage = 'SERVICES';
      await renderServices(ctx, draft);
      return;
    }

    if (draft.stage === 'SERVICES') {
      if (!data) return;
      if (data === CB.CONFIRM) {
        draft.stage = 'CONFIRM';
        await renderConfirm(ctx, draft);
        return;
      }
      const [prefix, serviceId] = parseCB(data);
      if (prefix !== CB.ADMIN_BARBER_TOGGLE_SVC || !serviceId) return;
      const idx = draft.selectedServiceIds.indexOf(serviceId);
      if (idx === -1) draft.selectedServiceIds.push(serviceId);
      else draft.selectedServiceIds.splice(idx, 1);
      await renderServices(ctx, draft);
      return;
    }

    if (draft.stage === 'CONFIRM') {
      if (data !== CB.CONFIRM) return;
      await ctx.answerCbQuery();
      await createBarberFromUser(draft.foundUserId!, draft.displayName!, draft.selectedServiceIds);
      await ctx.editMessageText(msg.admin.barberAddDone(draft.displayName!));
      await ctx.scene.leave();
    }
  },
);

adminBarberAddScene.use(sceneEscapeHatches());
