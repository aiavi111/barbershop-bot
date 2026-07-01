import { Role, BlockType } from '@prisma/client';
import { prisma } from '../prisma/client';

export function listActiveBarbers() {
  return prisma.barber.findMany({ where: { isActive: true }, include: { user: true }, orderBy: { displayName: 'asc' } });
}

export function listAllBarbers() {
  return prisma.barber.findMany({
    include: { user: true },
    orderBy: [{ isActive: 'desc' }, { displayName: 'asc' }],
  });
}

export function listBarbersForService(serviceId: string) {
  return prisma.barber.findMany({
    where: { isActive: true, services: { some: { serviceId } } },
    include: { user: true },
    orderBy: { displayName: 'asc' },
  });
}

export function getBarberById(id: string) {
  return prisma.barber.findUnique({
    where: { id },
    include: { user: true, services: { include: { service: true } } },
  });
}

export function getBarberByUserId(userId: string) {
  return prisma.barber.findUnique({ where: { userId }, include: { user: true } });
}

export async function createBarberFromUser(userId: string, displayName: string, serviceIds: string[]) {
  return prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { role: Role.BARBER } });
    const barber = await tx.barber.create({ data: { userId, displayName } });
    if (serviceIds.length) {
      await tx.barberService.createMany({ data: serviceIds.map((serviceId) => ({ barberId: barber.id, serviceId })) });
    }
    return barber;
  });
}

export function updateBarberDisplayName(barberId: string, displayName: string) {
  return prisma.barber.update({ where: { id: barberId }, data: { displayName } });
}

export function deactivateBarber(barberId: string) {
  return prisma.barber.update({ where: { id: barberId }, data: { isActive: false } });
}

export function reactivateBarber(barberId: string) {
  return prisma.barber.update({ where: { id: barberId }, data: { isActive: true } });
}

export async function setBarberServices(barberId: string, serviceIds: string[]) {
  return prisma.$transaction([
    prisma.barberService.deleteMany({ where: { barberId } }),
    prisma.barberService.createMany({ data: serviceIds.map((serviceId) => ({ barberId, serviceId })) }),
  ]);
}

export function getWorkingHours(barberId: string) {
  return prisma.workingHour.findMany({ where: { barberId }, orderBy: [{ weekday: 'asc' }, { startMin: 'asc' }] });
}

/** Replaces all shifts for a single weekday (0=Sunday..6=Saturday) with the given list. */
export async function setWorkingHoursForDay(
  barberId: string,
  weekday: number,
  shifts: Array<{ startMin: number; endMin: number }>,
) {
  return prisma.$transaction(async (tx) => {
    await tx.workingHour.deleteMany({ where: { barberId, weekday } });
    if (shifts.length) {
      await tx.workingHour.createMany({
        data: shifts.map((s) => ({ barberId, weekday, startMin: s.startMin, endMin: s.endMin })),
      });
    }
  });
}

/** Convenience for the admin UX shortcut "apply this schedule to every day of the week". */
export async function setWorkingHoursForAllDays(barberId: string, shifts: Array<{ startMin: number; endMin: number }>) {
  return prisma.$transaction(async (tx) => {
    await tx.workingHour.deleteMany({ where: { barberId } });
    const data: Array<{ barberId: string; weekday: number; startMin: number; endMin: number }> = [];
    for (let weekday = 0; weekday < 7; weekday++) {
      for (const s of shifts) data.push({ barberId, weekday, startMin: s.startMin, endMin: s.endMin });
    }
    if (data.length) await tx.workingHour.createMany({ data });
  });
}

export function addTimeBlock(barberId: string, startAt: Date, endAt: Date, type: BlockType, reason?: string) {
  return prisma.timeBlock.create({ data: { barberId, startAt, endAt, type, reason } });
}

export function removeTimeBlock(id: string) {
  return prisma.timeBlock.delete({ where: { id } });
}

export function getTimeBlockById(id: string) {
  return prisma.timeBlock.findUnique({ where: { id } });
}

export function listFutureTimeBlocks(barberId: string) {
  return prisma.timeBlock.findMany({ where: { barberId, endAt: { gt: new Date() } }, orderBy: { startAt: 'asc' } });
}
