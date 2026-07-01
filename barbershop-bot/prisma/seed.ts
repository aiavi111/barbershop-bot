import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  await prisma.settings.upsert({
    where: { id: 'singleton' },
    create: { id: 'singleton' },
    update: {},
  });
  // Barbers and services are intentionally NOT seeded with fake data — add them for
  // real from the bot itself (👥 Барберы / 💈 Услуги in the admin menu) after launch.
  console.log('Seed complete: settings row ensured.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
