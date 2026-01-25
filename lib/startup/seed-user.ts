import { prisma } from '@/lib/db'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/startup/seed-user' })

export async function seedDefaultUser() {
  logger.info('Seeding default user...')

  try {
    const existingUser = await prisma.user.findUnique({
      where: { id: 'default-user' },
    })

    if (!existingUser) {
      await prisma.user.create({
        data: {
          id: 'default-user',
          name: 'Default User',
          identities: {
            create: {
              provider: 'PASSWORD', // Mock provider
              providerUserId: 'default-user',
              isPrimary: true,
              metadata: {},
            },
          },
        },
      })
      logger.info('✅ Default user created')
    } else {
      logger.info('✅ Default user already exists')
    }
  } catch (error) {
    logger.error(`Failed to seed default user: ${error}`)
    // Don't throw, allow app to start
  }
}
