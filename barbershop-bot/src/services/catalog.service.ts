import { prisma } from '../prisma/client';

/** CRUD for the Service catalog (💈 Услуги). Named "catalog" to avoid clashing with the word "service" used everywhere for these modules themselves. */

export function listActiveServices() {
  return prisma.service.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
}

export function listAllServices() {
  return prisma.service.findMany({ orderBy: [{ isActive: 'desc' }, { name: 'asc' }] });
}

export function getServiceById(id: string) {
  return prisma.service.findUnique({ where: { id } });
}

export function createService(name: string, price: number, durationMin: number) {
  return prisma.service.create({ data: { name, price, durationMin } });
}

export function updateService(id: string, patch: Partial<{ name: string; price: number; durationMin: number }>) {
  return prisma.service.update({ where: { id }, data: patch });
}

export function deactivateService(id: string) {
  return prisma.service.update({ where: { id }, data: { isActive: false } });
}

export function reactivateService(id: string) {
  return prisma.service.update({ where: { id }, data: { isActive: true } });
}

export function listServicesForBarber(barberId: string) {
  return prisma.service.findMany({
    where: { isActive: true, barbers: { some: { barberId } } },
    orderBy: { name: 'asc' },
  });
}
