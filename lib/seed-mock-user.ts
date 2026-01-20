import { prisma } from '@/lib/db'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/seed-mock-user' })

export const MOCK_USER_ID = 'default-user'

export async function ensureMockUser() {
  try {
    const user = await prisma.user.upsert({
      where: { id: MOCK_USER_ID },
      update: {},
      create: {
        id: MOCK_USER_ID,
        name: 'Dev User',
      },
    })
    logger.info(`✅ Ensure mock user exists: ${user.id}`)
  } catch (error) {
    logger.error(`❌ Failed to ensure mock user: ${error}`)
  }
}
