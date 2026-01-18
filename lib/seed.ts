import { prisma } from '@/lib/db'
import fs from 'fs'
import path from 'path'
import os from 'os'
import { updateUserKubeconfig } from '@/lib/k8s/k8s-service-helper'
import { createAiproxyToken } from '@/lib/services/aiproxy'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/seed' })

export async function seedDefaultUser() {
  const userId = 'default-user'
  logger.info('Seeding default user...')

  try {
    // 1. Ensure user exists
    const user = await prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: {
        id: userId,
        name: 'Default User',
      }
    })

    // 2. Get Kubeconfig
    let kubeconfig = process.env.KUBECONFIG_CONTENT
    if (!kubeconfig) {
      const kubeconfigPath = process.env.KUBECONFIG || path.join(os.homedir(), '.kube', 'config')
      if (fs.existsSync(kubeconfigPath)) {
        kubeconfig = fs.readFileSync(kubeconfigPath, 'utf8')
      }
    }

    if (!kubeconfig) {
        logger.warn('Could not find KUBECONFIG in environment or ~/.kube/config. Skipping kubeconfig seed.')
        return { success: false, error: 'Kubeconfig not found' }
    }

    // 3. Update User Config
    await updateUserKubeconfig(userId, kubeconfig)

    // 4. Create Aiproxy Token (if configured)
    const tokenName = `fullstackagent-${userId}`
    let tokenInfo = null
    try {
        tokenInfo = await createAiproxyToken(tokenName, kubeconfig)
    } catch (e) {
        logger.error(`Failed to create aiproxy token: ${e}`)
    }

    if (tokenInfo?.token?.key && tokenInfo.anthropicBaseUrl) {
         await prisma.userConfig.upsert({
            where: { userId_key: { userId, key: 'ANTHROPIC_API_KEY' } },
            create: { userId, key: 'ANTHROPIC_API_KEY', value: tokenInfo.token.key, category: 'anthropic', isSecret: true },
            update: { value: tokenInfo.token.key }
        })
         await prisma.userConfig.upsert({
            where: { userId_key: { userId, key: 'ANTHROPIC_API' } },
            create: { userId, key: 'ANTHROPIC_API', value: tokenInfo.anthropicBaseUrl, category: 'anthropic', isSecret: false },
            update: { value: tokenInfo.anthropicBaseUrl }
        })
        if (tokenInfo.anthropicModel) {
            await prisma.userConfig.upsert({
                where: { userId_key: { userId, key: 'ANTHROPIC_MODEL' } },
                create: { userId, key: 'ANTHROPIC_MODEL', value: tokenInfo.anthropicModel, category: 'anthropic', isSecret: false },
                update: { value: tokenInfo.anthropicModel }
            })
        }
        if (tokenInfo.anthropicSmallFastModel) {
             await prisma.userConfig.upsert({
                where: { userId_key: { userId, key: 'ANTHROPIC_SMALL_FAST_MODEL' } },
                create: { userId, key: 'ANTHROPIC_SMALL_FAST_MODEL', value: tokenInfo.anthropicSmallFastModel, category: 'anthropic', isSecret: false },
                update: { value: tokenInfo.anthropicSmallFastModel }
            })
        }
    }
    logger.info('Default user seeded successfully')
    return { success: true, user }

  } catch (error) {
    logger.error(`Failed to seed default user: ${error}`)
    return { success: false, error: String(error) }
  }
}
