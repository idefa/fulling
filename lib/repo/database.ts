import type { Database, ResourceStatus } from '@prisma/client'
import { Prisma } from '@prisma/client'

import { prisma } from '@/lib/db'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/repo/database' })

// Get lock duration from environment variable, default to 5 seconds
const LOCK_DURATION_SECONDS = parseInt(process.env.DATABASE_LOCK_DURATION_SECONDS || '5', 10)

// Define include structure for database with relations (reusable)
const databaseWithRelationsInclude = {
  project: {
    include: {
      user: true,
    },
  },
} satisfies Prisma.DatabaseInclude

// Type inference from include structure
type DatabaseWithRelations = Prisma.DatabaseGetPayload<{
  include: typeof databaseWithRelationsInclude
}>

/**
 * Get databases with project and user relations
 * Supports custom where clause
 */
export async function getDatabaseWithRelations(args?: {
  where?: Prisma.DatabaseWhereInput
  orderBy?: Prisma.DatabaseOrderByWithRelationInput
  take?: number
  skip?: number
}) {
  return await prisma.database.findMany({
    where: args?.where,
    orderBy: args?.orderBy,
    take: args?.take,
    skip: args?.skip,
    include: databaseWithRelationsInclude,
  })
}

/**
 * Atomically acquire and lock databases for processing
 * SQLite compatible version (optimistic locking loop)
 *
 * @param limit - Maximum number of databases to acquire
 * @param baseLockSeconds - Base lock duration in seconds
 * @param randomOffsetSeconds - Random offset range (0 to this value)
 * @returns Array of locked databases with relations
 */
export async function acquireAndLockDatabases(
  limit: number = 10,
  baseLockSeconds: number = LOCK_DURATION_SECONDS,
  randomOffsetSeconds: number = 2
): Promise<DatabaseWithRelations[]> {
  try {
    const now = new Date()
    const randomSeconds = Math.random() * randomOffsetSeconds
    const lockExpiryMs = (baseLockSeconds + randomSeconds) * 1000
    const lockUntil = new Date(now.getTime() + lockExpiryMs)

    // SQLite-compatible optimistic locking loop
    const lockedIds: string[] = []

    // 1. Find candidates
    const candidates = await prisma.database.findMany({
      where: {
        status: { in: ['CREATING', 'STARTING', 'STOPPING', 'TERMINATING'] },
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
        const result = await prisma.database.updateMany({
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
      `Atomically acquired and locked ${lockedIds.length} databases (limit: ${limit}, lock until: ${lockUntil.toISOString()})`
    )

    // Fetch full relations for the locked databases
    const databasesWithRelations = await prisma.database.findMany({
      where: {
        id: {
          in: lockedIds,
        },
      },
      include: databaseWithRelationsInclude,
    })

    return databasesWithRelations
  } catch (error) {
    logger.error(`Error acquiring and locking databases: ${error}`)
    return []
  }
}

/**
 * Update database status
 * SQLite compatible version (direct update)
 *
 * @param databaseId - Database ID
 * @param newStatus - New status to set
 * @returns True if updated, false if not found
 */
export async function updateDatabaseStatus(
  databaseId: string,
  newStatus: ResourceStatus
): Promise<boolean> {
  try {
    logger.info(`Attempting to update database ${databaseId} status to ${newStatus}`)

    // Direct update (SQLite compatible)
    await prisma.database.update({
        where: { id: databaseId },
        data: {
          status: newStatus,
          updatedAt: new Date(),
        },
    })

    logger.info(`Database ${databaseId} status updated to ${newStatus}`)
    return true
  } catch (error) {
    logger.error(`Failed to update database ${databaseId} status: ${error}`)
    return false
  }
}

/**
 * Update database connection information
 *
 * @param databaseId - Database ID
 * @param credentials - Database credentials
 * @returns Updated database
 */
export async function updateDatabaseCredentials(
  databaseId: string,
  credentials: {
    host: string
    port: number
    database: string
    username: string
    password: string
    connectionUrl: string
  }
): Promise<Database> {
  logger.info(`Updating database ${databaseId} credentials`)

  const updatedDatabase = await prisma.database.update({
    where: { id: databaseId },
    data: {
      host: credentials.host,
      port: credentials.port,
      database: credentials.database,
      username: credentials.username,
      password: credentials.password,
      connectionUrl: credentials.connectionUrl,
      updatedAt: new Date(),
    },
  })

  logger.info(`Database ${databaseId} credentials updated`)

  return updatedDatabase
}

/**
 * Delete database record from the database
 * This performs a hard delete (removes the record from the database)
 * Note: K8s resources should be deleted separately by the event handler
 *
 * @param databaseId - Database ID
 * @returns Deleted database record
 */
export async function deleteDatabase(databaseId: string): Promise<Database> {
  logger.info(`Deleting database record ${databaseId}`)

  const deletedDatabase = await prisma.database.delete({
    where: { id: databaseId },
  })

  logger.info(`Database record ${databaseId} deleted`)

  return deletedDatabase
}

export { LOCK_DURATION_SECONDS }
