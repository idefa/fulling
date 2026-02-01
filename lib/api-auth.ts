/**
 * API Authentication Utilities
 *
 * Unified authentication helpers for Next.js 15 App Router API routes
 * BYPASSED FOR MINIMAL PROJECT MANAGEMENT VERSION
 */

import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

// import { auth } from '@/lib/auth' // Auth disabled
import { prisma } from '@/lib/db'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/api-auth' })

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

const MOCK_SESSION: AuthSession = {
  user: {
    id: 'default-user',
    name: 'Default User',
  },
}

/**
 * Ensure default user exists in DB
 */
async function ensureDefaultUser() {
  try {
    await prisma.user.upsert({
      where: { id: MOCK_SESSION.user.id },
      update: {},
      create: {
        id: MOCK_SESSION.user.id,
        name: MOCK_SESSION.user.name,
      },
    })
  } catch (error) {
    logger.error(`Failed to ensure default user: ${error}`)
  }
}

/**
 * Higher-Order Function: Wrap API route handlers with authentication
 * BYPASSED: Always returns default user session
 */
export function withAuth<T = unknown>(handler: AuthenticatedHandler<T>) {
  return async (req: NextRequest, context: RouteContext): Promise<NextResponse<T>> => {
    await ensureDefaultUser()
    return await handler(req, context, MOCK_SESSION)
  }
}

/**
 * Manual auth check: Returns session or throws 401 response
 * BYPASSED: Always returns default user session
 */
export async function requireAuth(req: NextRequest): Promise<AuthSession> {
  await ensureDefaultUser()
  return MOCK_SESSION
}

/**
 * Optional auth check: Returns session or null
 * BYPASSED: Always returns default user session
 */
export async function optionalAuth(): Promise<AuthSession | null> {
  await ensureDefaultUser()
  return MOCK_SESSION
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

  return sandbox
}
