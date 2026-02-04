/**
 * API Authentication Utilities
 *
 * Unified authentication helpers for Next.js 15 App Router API routes
 * Based on NextAuth v5 best practices
 *
 * MODIFIED: Authentication is bypassed for minimal project management.
 * Always returns a default user session.
 */

import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

import { prisma } from '@/lib/db'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/api-auth' })

// Constants for bypassed auth
const MOCK_USER_ID = 'default-user'
const MOCK_USER_NAME = 'Default User'

/**
 * Authenticated session interface
 * Extends NextAuth session with guaranteed user.id
 */
export interface AuthSession {
  user: {
    id: string
    name?: string | null
  }
}

/**
 * Route context type for Next.js 15 App Router
 * params is a Promise in Next.js 15+
 */
export interface RouteContext {
  params: Promise<Record<string, string | string[]>>
}

/**
 * Authenticated route handler type
 */
type AuthenticatedHandler<T = unknown> = (
  req: NextRequest,
  context: RouteContext,
  session: AuthSession
) => Promise<NextResponse<T>> | NextResponse<T>

/**
 * Helper to ensure the default user exists in the database
 */
async function ensureDefaultUser() {
  try {
    await prisma.user.upsert({
      where: { id: MOCK_USER_ID },
      update: {},
      create: {
        id: MOCK_USER_ID,
        name: MOCK_USER_NAME,
      },
    })
  } catch (error) {
    logger.error(`Failed to upsert default user: ${error}`)
    // Continue anyway, might have failed due to race condition or other issue
  }
}

/**
 * Higher-Order Function: Wrap API route handlers with authentication
 *
 * BYPASSED: Always returns default user session.
 */
export function withAuth<T = unknown>(handler: AuthenticatedHandler<T>) {
  return async (req: NextRequest, context: RouteContext): Promise<NextResponse<T>> => {
    // Ensure default user exists
    await ensureDefaultUser()

    const session: AuthSession = {
        user: {
            id: MOCK_USER_ID,
            name: MOCK_USER_NAME
        }
    }

    // Call the original handler with verified session
    return await handler(req, context, session)
  }
}

/**
 * Manual auth check: Returns session or throws 401 response
 *
 * BYPASSED: Always returns default user session.
 */
export async function requireAuth(req: NextRequest): Promise<AuthSession> {
  await ensureDefaultUser()

  return {
    user: {
      id: MOCK_USER_ID,
      name: MOCK_USER_NAME
    }
  }
}

/**
 * Optional auth check: Returns session or null (no error)
 *
 * BYPASSED: Always returns default user session.
 */
export async function optionalAuth(): Promise<AuthSession | null> {
  await ensureDefaultUser()

  return {
    user: {
      id: MOCK_USER_ID,
      name: MOCK_USER_NAME
    }
  }
}

/**
 * Business logic helper: Verify user owns a project
 */
export async function verifyProjectAccess(projectId: string, userId: string) {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      userId: userId,
    },
  })

  if (!project) {
    logger.warn(`Project access denied: projectId=${projectId}, userId=${userId}`)
    throw NextResponse.json({ error: 'Project not found' }, { status: 404 })
  }

  logger.debug(`Project access granted: projectId=${projectId}, userId=${userId}`)
  return project
}

/**
 * Business logic helper: Verify user owns a project (with relations)
 */
export async function verifyProjectAccessWithRelations(projectId: string, userId: string) {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      userId: userId,
    },
    include: {
      sandboxes: true,
      environments: true,
    },
  })

  if (!project) {
    logger.warn(`Project access denied: projectId=${projectId}, userId=${userId}`)
    throw NextResponse.json({ error: 'Project not found' }, { status: 404 })
  }

  logger.debug(`Project access granted (with relations): projectId=${projectId}, userId=${userId}`)
  return project
}

/**
 * Business logic helper: Verify user owns a sandbox
 */
export async function verifySandboxAccess(sandboxId: string, userId: string) {
  const sandbox = await prisma.sandbox.findFirst({
    where: {
      id: sandboxId,
    },
    include: {
      project: {
        select: {
          userId: true,
        },
      },
    },
  })

  if (!sandbox || sandbox.project.userId !== userId) {
    logger.warn(`Sandbox access denied: sandboxId=${sandboxId}, userId=${userId}`)
    throw NextResponse.json({ error: 'Sandbox not found' }, { status: 404 })
  }

  logger.debug(`Sandbox access granted: sandboxId=${sandboxId}, userId=${userId}`)
  return sandbox
}
