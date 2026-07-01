import { Role } from '@prisma/client';
import { prisma } from '../prisma/client';

export function findUserByTelegramId(telegramId: bigint) {
  return prisma.user.findUnique({ where: { telegramId } });
}

export function findUserByUsername(username: string) {
  const clean = username.replace(/^@/, '');
  return prisma.user.findFirst({ where: { username: { equals: clean, mode: 'insensitive' } } });
}

export interface RegisterClientParams {
  telegramId: bigint;
  username?: string | null;
  firstName: string;
  lastName?: string | null;
  phone: string;
}

export async function registerClient(params: RegisterClientParams) {
  return prisma.user.upsert({
    where: { telegramId: params.telegramId },
    create: {
      telegramId: params.telegramId,
      username: params.username ?? null,
      firstName: params.firstName,
      lastName: params.lastName ?? null,
      phone: params.phone,
      role: Role.CLIENT,
    },
    update: {
      phone: params.phone,
      firstName: params.firstName,
      lastName: params.lastName ?? undefined,
      username: params.username ?? undefined,
    },
  });
}

export function isRegisteredClient(user: { phone: string | null } | null | undefined): boolean {
  return Boolean(user?.phone);
}

export function displayName(user: { firstName: string; lastName?: string | null }): string {
  return [user.firstName, user.lastName].filter(Boolean).join(' ');
}
