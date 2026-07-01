import { prisma } from '../prisma/client';
import { env } from '../config/env';

const SINGLETON_ID = 'singleton';

export async function getSettings() {
  return prisma.settings.upsert({
    where: { id: SINGLETON_ID },
    create: { id: SINGLETON_ID },
    update: {},
  });
}

/** ENV takes priority (simple ops override); otherwise whatever was bound via /bindgroup. */
export async function getGroupChatId(): Promise<bigint | null> {
  if (env.groupChatIdFromEnv) return env.groupChatIdFromEnv;
  const settings = await getSettings();
  return settings.groupChatId ?? null;
}

export async function setGroupChatId(chatId: bigint) {
  return prisma.settings.upsert({
    where: { id: SINGLETON_ID },
    create: { id: SINGLETON_ID, groupChatId: chatId },
    update: { groupChatId: chatId },
  });
}

export async function updateContactInfo(contactInfo: string) {
  return prisma.settings.upsert({
    where: { id: SINGLETON_ID },
    create: { id: SINGLETON_ID, contactInfo },
    update: { contactInfo },
  });
}
