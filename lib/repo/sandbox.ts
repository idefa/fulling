import type { ResourceStatus, Sandbox } from '@prisma/client'
import { Prisma } from '@prisma/client'

import { prisma } from '@/lib/db'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/repo/sandbox' })

// Get lock duration from environment variable, default to 5 seconds
const LOCK_DURATION_SECONDS = parseInt(process.env.SANDBOX_LOCK_DURATION_SECONDS || '5', 10)

// Define include structure for sandbox with relations (reusable)
const sandboxWithRelationsInclude = {
  project: {
    include: {
      user: true,
    },
  },
} satisfies Prisma.SandboxInclude

// Type inference from include structure
type SandboxWithRelations = Prisma.SandboxGetPayload<{
  include: typeof sandboxWithRelationsInclude
}>

/**
 * Get sandboxes with project and user relations
 * Supports custom where clause
 */
export async function getSandboxWithRelations(args?: {
  where?: Prisma.SandboxWhereInput
  orderBy?: Prisma.SandboxOrderByWithRelationInput
  take?: number
  skip?: number
}) {
  return await prisma.sandbox.findMany({
    where: args?.where,
    orderBy: args?.orderBy,
    take: args?.take,
    skip: args?.skip,
    include: sandboxWithRelationsInclude,
  })
}

/**
 * Atomically acquire and lock sandboxes for processing
 * SQLite compatible version (optimistic locking loop)
 *
 * @param limit - Maximum number of sandboxes to acquire
 * @param baseLockSeconds - Base lock duration in seconds
 * @param randomOffsetSeconds - Random offset range (0 to this value)
 * @returns Array of locked sandboxes with relations
 */
export async function acquireAndLockSandboxes(
  limit: number = 10,
  baseLockSeconds: number = LOCK_DURATION_SECONDS,
  randomOffsetSeconds: number = 2
): Promise<SandboxWithRelations[]> {
  try {
    const now = new Date()
    const randomSeconds = Math.random() * randomOffsetSeconds
    const lockExpiryMs = (baseLockSeconds + randomSeconds) * 1000
    const lockUntil = new Date(now.getTime() + lockExpiryMs)

    // SQLite-compatible optimistic locking loop
    const lockedIds: string[] = []

    // 1. Find candidates
    const candidates = await prisma.sandbox.findMany({
      where: {
        status: { in: ['CREATING', 'STARTING', 'STOPPING', 'TERMINATING', 'UPDATING'] },
        OR: [
          { lockedUntil: null },
          { lockedUntil: { lte: now } }
        ]
      },
      orderBy: { updatedAt: 'asc' },
      take: limit * 2 // Fetch more to reduce retries
    })

    // 2. Try to lock each candidate
    for (const candidate of candidates) {
      if (lockedIds.length >= limit) break;

      try {
        const result = await prisma.sandbox.updateMany({
          where: {
            id: candidate.id,
            // Ensure strictly that it's still unlocked
            OR: [
               { lockedUntil: null },
               { lockedUntil: { lte: now } }
            ]
          },
          data: {
            lockedUntil: lockUntil,
            updatedAt: new Date()
          }
        })

        if (result.count > 0) {
          lockedIds.push(candidate.id)
        }
      } catch (e) {
        // Ignore contention errors
      }
    }

    if (lockedIds.length === 0) {
      return []
    }

    logger.info(
      `Atomically acquired and locked ${lockedIds.length} sandboxes (limit: ${limit}, lock until: ${lockUntil.toISOString()})`
    )

    // Fetch full relations for the locked sandboxes
    const sandboxesWithRelations = await prisma.sandbox.findMany({
      where: {
        id: {
          in: lockedIds,
        },
      },
      include: sandboxWithRelationsInclude,
    })

    return sandboxesWithRelations
  } catch (error) {
    logger.error(`Error acquiring and locking sandboxes: ${error}`)
    return []
  }
}

/**
 * Update sandbox status
 * SQLite compatible version (direct update)
 *
 * @param sandboxId - Sandbox ID
 * @param newStatus - New status to set
 * @returns True if updated, false if not found
 */
export async function updateSandboxStatus(
  sandboxId: string,
  newStatus: ResourceStatus
): Promise<boolean> {
  try {
    logger.info(`Attempting to update sandbox ${sandboxId} status to ${newStatus}`)

    // Direct update (SQLite compatible)
    await prisma.sandbox.update({
        where: { id: sandboxId },
        data: {
          status: newStatus,
          updatedAt: new Date(),
        },
    })

    logger.info(`Sandbox ${sandboxId} status updated to ${newStatus}`)
    return true
  } catch (error) {
    logger.error(`Failed to update sandbox ${sandboxId} status: ${error}`)
    return false
  }
}

/**
 * Update sandbox URLs after creation
 *
 * @param sandboxId - Sandbox ID
 * @param publicUrl - Public application URL
 * @param ttydUrl - Terminal URL
 * @param fileBrowserUrl - File browser URL
 * @returns Updated sandbox
 */
export async function updateSandboxUrls(
  sandboxId: string,
  publicUrl: string,
  ttydUrl: string,
  fileBrowserUrl: string
): Promise<Sandbox> {
  logger.info(`Updating sandbox ${sandboxId} URLs`)

  const sandbox = await prisma.sandbox.update({
    where: { id: sandboxId },
    data: {
      publicUrl,
      ttydUrl,
      fileBrowserUrl,
      updatedAt: new Date(),
    },
  })

  logger.info(`Sandbox ${sandboxId} URLs updated`)

  return sandbox
}

/**
 * Delete sandbox record from the database
 * This performs a hard delete (removes the record from the database)
 * Note: K8s resources should be deleted separately by the event handler
 *
 * @param sandboxId - Sandbox ID
 * @returns Deleted sandbox record
 */
export async function deleteSandbox(sandboxId: string): Promise<Sandbox> {
  logger.info(`Deleting sandbox record ${sandboxId}`)

  const deletedSandbox = await prisma.sandbox.delete({
    where: { id: sandboxId },
  })

  logger.info(`Sandbox record ${sandboxId} deleted`)

  return deletedSandbox
}

export { LOCK_DURATION_SECONDS }
export type { SandboxWithRelations }
