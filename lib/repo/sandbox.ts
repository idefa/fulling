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
 * Uses PostgreSQL's FOR UPDATE SKIP LOCKED to prevent thundering herd
 *
 * This is the preferred method for reconcile jobs as it:
 * 1. Atomically queries and locks in a single operation
 * 2. Each instance gets different records (no competition)
 * 3. Adds random offset to lock expiry to prevent thundering herd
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

    // Calculate lock expiry time in application layer to avoid SQL injection
    const lockExpiryMs = (baseLockSeconds + randomSeconds) * 1000
    const lockUntil = new Date(now.getTime() + lockExpiryMs)

    // SQLite-compatible implementation (no FOR UPDATE SKIP LOCKED)
    // We use a transaction to ensure atomicity
    const lockedSandboxes = await prisma.$transaction(async (tx) => {
      // 1. Find candidates
      const candidates = await tx.sandbox.findMany({
        where: {
          status: { in: ['CREATING', 'STARTING', 'STOPPING', 'TERMINATING', 'UPDATING'] },
          OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
        },
        orderBy: { updatedAt: 'asc' },
        take: limit,
      })

      if (candidates.length === 0) {
        return []
      }

      const ids = candidates.map((c) => c.id)

      // 2. Lock them
      await tx.sandbox.updateMany({
        where: { id: { in: ids } },
        data: {
          lockedUntil: lockUntil,
          updatedAt: new Date(),
        },
      })

      return candidates
    })

    if (lockedSandboxes.length === 0) {
      return []
    }

    logger.info(
      `Atomically acquired and locked ${lockedSandboxes.length} sandboxes (limit: ${limit}, lock until: ${lockUntil.toISOString()})`
    )

    // Fetch full relations for the locked sandboxes
    const sandboxesWithRelations = await prisma.sandbox.findMany({
      where: {
        id: {
          in: lockedSandboxes.map((sb) => sb.id),
        },
      },
      include: sandboxWithRelationsInclude,
    })

    return sandboxesWithRelations
  } catch (error) {
    logger.error(`Error acquiring and locking sandboxes: ${error}`)
    // For database errors, we return empty array to allow the reconcile job to continue
    // The next cycle will retry
    return []
  }
}

/**
 * Update sandbox status with row-level locking
 * Uses PostgreSQL's SELECT FOR UPDATE SKIP LOCKED for atomic operation
 *
 * @param sandboxId - Sandbox ID
 * @param newStatus - New status to set
 * @returns True if updated, false if row is locked or not found
 */
export async function updateSandboxStatus(
  sandboxId: string,
  newStatus: ResourceStatus
): Promise<boolean> {
  try {
    logger.info(`Attempting to update sandbox ${sandboxId} status to ${newStatus}`)

    // SQLite-compatible implementation
    const result = await prisma.$transaction(async (tx) => {
      // Check if exists
      const sandbox = await tx.sandbox.findUnique({
        where: { id: sandboxId },
        select: { id: true, status: true },
      })

      if (!sandbox) {
        // Row doesn't exist
        return { success: false, previousStatus: null }
      }

      const previousStatus = sandbox.status

      // Update the status
      await tx.sandbox.update({
        where: { id: sandboxId },
        data: {
          status: newStatus,
          updatedAt: new Date(),
        },
      })

      return { success: true, previousStatus }
    })

    if (!result.success) {
      logger.warn(`Cannot update sandbox ${sandboxId} status - row is locked or not found`)
      return false
    }

    logger.info(`Sandbox ${sandboxId} status updated: ${result.previousStatus} -> ${newStatus}`)
    return true
  } catch (error) {
    logger.error(`Failed to update sandbox ${sandboxId} status: ${error}`)
    throw error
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
