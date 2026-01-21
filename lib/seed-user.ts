import fs from 'fs'
import path from 'path'
import os from 'os'
import { prisma } from '@/lib/db'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/seed-user' })

const DEFAULT_USER_ID = 'default-user'
const DEFAULT_USER_NAME = 'Default User'

/**
 * Seed the default user and their configuration
 */
export async function seedDefaultUser() {
  logger.info('Seeding default user...')

  try {
    // 1. Create or update the default user
    await prisma.user.upsert({
      where: { id: DEFAULT_USER_ID },
      update: { name: DEFAULT_USER_NAME },
      create: {
        id: DEFAULT_USER_ID,
        name: DEFAULT_USER_NAME,
      },
    })
    logger.info(`✅ Default user ensured: ${DEFAULT_USER_ID}`)

    // 2. Try to find and seed Kubeconfig
    let kubeconfigContent = ''

    // Check env var for content
    if (process.env.KUBE_CONFIG_CONTENT) {
        kubeconfigContent = process.env.KUBE_CONFIG_CONTENT
        logger.info('Found kubeconfig in KUBE_CONFIG_CONTENT env var')
    }
    // Check env var for file path
    else if (process.env.KUBECONFIG) {
        try {
            if (fs.existsSync(process.env.KUBECONFIG)) {
                kubeconfigContent = fs.readFileSync(process.env.KUBECONFIG, 'utf8')
                logger.info(`Found kubeconfig at ${process.env.KUBECONFIG}`)
            }
        } catch (e) {
            logger.warn(`Failed to read KUBECONFIG at ${process.env.KUBECONFIG}: ${e}`)
        }
    }
    // Check default location ~/.kube/config
    else {
        const homeDir = os.homedir()
        const defaultPath = path.join(homeDir, '.kube', 'config')
        if (fs.existsSync(defaultPath)) {
             try {
                kubeconfigContent = fs.readFileSync(defaultPath, 'utf8')
                logger.info(`Found kubeconfig at ${defaultPath}`)
             } catch (e) {
                 logger.warn(`Failed to read kubeconfig at ${defaultPath}: ${e}`)
             }
        }
    }

    if (kubeconfigContent) {
        await prisma.userConfig.upsert({
            where: {
                userId_key: {
                    userId: DEFAULT_USER_ID,
                    key: 'KUBECONFIG'
                }
            },
            create: {
                userId: DEFAULT_USER_ID,
                key: 'KUBECONFIG',
                value: kubeconfigContent,
                category: 'kc',
                isSecret: true
            },
            update: {
                value: kubeconfigContent
            }
        })
        logger.info('✅ Kubeconfig seeded for default user')
    } else {
        logger.warn('⚠️ No kubeconfig found. Project creation may fail if K8s access is required.')
    }

  } catch (error) {
    logger.error(`Failed to seed default user: ${error}`)
    // Don't throw, allow app to start even if seeding fails (though things might be broken)
  }
}
