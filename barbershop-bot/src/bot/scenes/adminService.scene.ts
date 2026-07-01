import { Scenes } from 'telegraf';
import type { BotContext } from '../types';
import type { AdminServiceDraft } from '../../types';
import { sceneEscapeHatches, showStep, getCallbackData, getMessageText } from './common/sceneHelpers';
import { cancelOnlyKeyboard, confirmCancelKeyboard } from '../keyboards/common.keyboards';
import { CB } from '../../constants/callbacks';
import { msg } from '../../constants/messages';
import { getServiceById, createService, updateService } from '../../services/catalog.service';
import { formatPrice, formatDuration } from '../../utils/format';

async function renderName(ctx: BotContext, draft: AdminServiceDraft, header?: string) {
  const base = draft.mode === 'ADD' ? msg.admin.serviceAddAskName : msg.admin.serviceEditAskName;
  await showStep(ctx, draft, header ? `${header}\n\n${base}` : base, cancelOnlyKeyboard());
}

async function renderPrice(ctx: BotContext, draft: AdminServiceDraft, header?: string) {
  const base = draft.mode === 'ADD' ? msg.admin.serviceAddAskPrice : msg.admin.serviceEditAskPrice;
  await showStep(ctx, draft, header ? `${header}\n\n${base}` : base, cancelOnlyKeyboard());
}

async function renderDuration(ctx: BotContext, draft: AdminServiceDraft, header?: string) {
  const base = draft.mode === 'ADD' ? msg.admin.serviceAddAskDuration : msg.admin.serviceEditAskDuration;
  await showStep(ctx, draft, header ? `${header}\n\n${base}` : base, cancelOnlyKeyboard());
}

async function renderConfirm(ctx: BotContext, draft: AdminServiceDraft) {
  const text = `Название: ${draft.name}\nЦена: ${formatPrice(draft.price!)}\nДлительность: ${formatDuration(draft.durationMin!)}\n\nСохранить?`;
  await showStep(ctx, draft, text, confirmCancelKeyboard());
}

export const adminServiceScene = new Scenes.WizardScene<BotContext>(
  'adminService',

  async (ctx) => {
    const init = (ctx.wizard.state ?? {}) as { mode?: 'ADD' | 'EDIT'; serviceId?: string };
    let draft: AdminServiceDraft;

    if (init.mode === 'EDIT' && init.serviceId) {
      const existing = await getServiceById(init.serviceId);
      if (!existing) {
        await ctx.scene.leave();
        return;
      }
      draft = {
        mode: 'EDIT',
        stage: 'NAME',
        serviceId: init.serviceId,
        name: existing.name,
        price: existing.price,
        durationMin: existing.durationMin,
      };
    } else {
      draft = { mode: 'ADD', stage: 'NAME' };
    }

    ctx.scene.session.adminServiceDraft = draft;
    ctx.wizard.next();
    await renderName(ctx, draft);
  },

  async (ctx) => {
    const draft = ctx.scene.session.adminServiceDraft;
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

    if (draft.stage === 'NAME') {
      const text = getMessageText(ctx)?.trim();
      if (!text) return;
      if (!(draft.mode === 'EDIT' && text === '-')) {
        draft.name = text;
      }
      draft.stage = 'PRICE';
      await renderPrice(ctx, draft);
      return;
    }

    if (draft.stage === 'PRICE') {
      const text = getMessageText(ctx)?.trim();
      if (!text) return;
      if (!(draft.mode === 'EDIT' && text === '-')) {
        const n = Number(text.replace(',', '.'));
        if (!Number.isFinite(n) || n <= 0) {
          await renderPrice(ctx, draft, msg.admin.serviceInvalidNumber);
          return;
        }
        draft.price = Math.round(n);
      }
      draft.stage = 'DURATION';
      await renderDuration(ctx, draft);
      return;
    }

    if (draft.stage === 'DURATION') {
      const text = getMessageText(ctx)?.trim();
      if (!text) return;
      if (!(draft.mode === 'EDIT' && text === '-')) {
        const n = Number(text.replace(',', '.'));
        if (!Number.isFinite(n) || n <= 0) {
          await renderDuration(ctx, draft, msg.admin.serviceInvalidNumber);
          return;
        }
        draft.durationMin = Math.round(n);
      }
      draft.stage = 'CONFIRM';
      await renderConfirm(ctx, draft);
      return;
    }

    if (draft.stage === 'CONFIRM') {
      if (data !== CB.CONFIRM) return;
      await ctx.answerCbQuery();
      if (draft.mode === 'ADD') {
        await createService(draft.name!, draft.price!, draft.durationMin!);
        await ctx.editMessageText(msg.admin.serviceAddDone(draft.name!));
      } else {
        await updateService(draft.serviceId!, { name: draft.name, price: draft.price, durationMin: draft.durationMin });
        await ctx.editMessageText(msg.admin.serviceEditDone);
      }
      await ctx.scene.leave();
    }
  },
);

adminServiceScene.use(sceneEscapeHatches());
