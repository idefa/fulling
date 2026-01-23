import { prisma } from '@/lib/db';
import { logger as baseLogger } from '@/lib/logger';

const logger = baseLogger.child({ module: 'lib/startup/seed-default-user' });

export async function seedDefaultUser() {
  const userId = 'default-user';
  try {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      logger.info('Seeding default user...');
      await prisma.user.create({
        data: {
          id: userId,
          name: 'Default User',
        }
      });
      logger.info('Default user seeded successfully.');
    } else {
      logger.info('Default user already exists.');
    }
  } catch (error) {
    logger.error(`Failed to seed default user: ${error}`);
  }
}
