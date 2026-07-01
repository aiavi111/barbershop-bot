import { telegram } from '../bot/telegramClient';
import { logger } from '../utils/logger';
import { msg, type BookingSummaryView, type GroupNotifyView } from '../constants/messages';
import { getGroupChatId } from './settings.service';
import { formatDateHuman, formatTime } from '../utils/datetime';
import { displayName } from './user.service';
import { reviewRatingKeyboard } from '../bot/keyboards/review.keyboards';
import type { FullBooking } from './booking.service';

function toSummaryView(b: FullBooking): BookingSummaryView {
  return {
    serviceName: b.service.name,
    barberName: b.barber.displayName,
    dateLabel: formatDateHuman(b.startAt),
    timeLabel: formatTime(b.startAt),
    price: b.priceSnapshot,
  };
}

function clientDisplayName(b: FullBooking): string {
  if (b.client) return displayName(b.client);
  return b.clientNameManual ?? 'Клиент';
}

/** View for messages sent to the barber (needs price, matches BookingSummaryView + who). */
function toBarberView(b: FullBooking): BookingSummaryView & { clientName: string } {
  return { ...toSummaryView(b), clientName: clientDisplayName(b) };
}

/** View for the staff-group message — spec's template has no price line, just who/what/when. */
function toGroupView(b: FullBooking): GroupNotifyView {
  const s = toSummaryView(b);
  return {
    clientName: clientDisplayName(b),
    barberName: s.barberName,
    serviceName: s.serviceName,
    dateLabel: s.dateLabel,
    timeLabel: s.timeLabel,
  };
}

async function safeSend(chatId: bigint | number | string, text: string): Promise<void> {
  try {
    await telegram.sendMessage(chatId.toString(), text, { parse_mode: 'HTML' });
  } catch (err) {
    logger.warn({ err, chatId: chatId.toString() }, 'Failed to deliver a Telegram notification');
  }
}

/**
 * The client who just booked always sees their confirmation inline (the wizard edits its
 * own message) — so this only needs to reach the barber and the staff group.
 */
export async function notifyNewBooking(b: FullBooking): Promise<void> {
  await safeSend(b.barber.user.telegramId, msg.barber.notifyNewBooking(toBarberView(b)));
  const groupId = await getGroupChatId();
  if (groupId) await safeSend(groupId, msg.group.newBooking(toGroupView(b)));
}

/**
 * `notifyClient` should be true when the cancellation was NOT initiated by the client
 * themselves (e.g. an admin deleted the booking) — otherwise they'd get a redundant push
 * on top of the confirmation they already saw inline.
 */
export async function notifyCancelledBooking(b: FullBooking, notifyClient: boolean): Promise<void> {
  if (notifyClient && b.client) {
    await safeSend(b.client.telegramId, msg.client.notifyCancelledByShop(toSummaryView(b)));
  }
  await safeSend(b.barber.user.telegramId, msg.barber.notifyCancelled(toBarberView(b)));
  const groupId = await getGroupChatId();
  if (groupId) await safeSend(groupId, msg.group.cancelled(toGroupView(b)));
}

export async function notifyRescheduledBooking(b: FullBooking, oldStartAt: Date): Promise<void> {
  const oldLabel = `${formatDateHuman(oldStartAt)} ${formatTime(oldStartAt)}`;
  await safeSend(b.barber.user.telegramId, msg.barber.notifyRescheduled(toBarberView(b), oldLabel));
  const groupId = await getGroupChatId();
  if (groupId) {
    await safeSend(groupId, msg.group.rescheduled(toGroupView(b), formatDateHuman(oldStartAt), formatTime(oldStartAt)));
  }
}

export async function sendClientReminder(b: FullBooking, kind: '24h' | '2h' | '30m'): Promise<void> {
  if (!b.client) return;
  const view = toSummaryView(b);
  const text =
    kind === '24h' ? msg.client.reminder24h(view) : kind === '2h' ? msg.client.reminder2h(view) : msg.client.reminder30m(view);
  await safeSend(b.client.telegramId, text);
}

export async function sendBarberReminder(b: FullBooking, kind: '24h' | '1h'): Promise<void> {
  const view = toBarberView(b);
  const text = kind === '24h' ? msg.barber.reminder24h(view) : msg.barber.reminder1h(view);
  await safeSend(b.barber.user.telegramId, text);
}

export async function sendReviewRequest(b: FullBooking): Promise<void> {
  if (!b.client) return;
  try {
    await telegram.sendMessage(b.client.telegramId.toString(), msg.client.reviewRequest, {
      reply_markup: reviewRatingKeyboard(b.id).reply_markup,
    });
  } catch (err) {
    logger.warn({ err }, 'Failed to send review request');
  }
}
