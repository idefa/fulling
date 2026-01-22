import { prisma } from '@/lib/db'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/seed-user' })

const MOCK_USER_ID = 'default-user'
const MOCK_USER_NAME = 'Default User'

/**
 * Ensure the default mock user exists in the database
 */
export async function seedDefaultUser() {
  try {
    const existingUser = await prisma.user.findUnique({
      where: { id: MOCK_USER_ID },
    })

    if (existingUser) {
      logger.info(`Default user '${MOCK_USER_ID}' already exists.`)
      return
    }

    logger.info(`Creating default user '${MOCK_USER_ID}'...`)
    await prisma.user.create({
      data: {
        id: MOCK_USER_ID,
        name: MOCK_USER_NAME,
      },
    })
    logger.info(`Default user '${MOCK_USER_ID}' created successfully.`)
  } catch (error) {
    logger.error(`Failed to seed default user: ${error}`)
    // Don't throw, just log. This might fail if database is not reachable yet,
    // but the app should try to recover or fail later when accessed.
  }
}
