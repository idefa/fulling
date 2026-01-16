/**
 * API Authentication Utilities
 *
 * MODIFIED: Bypasses authentication for minimized project branch.
 * Always injects MOCK_USER_ID.
 */

import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

import { prisma } from '@/lib/db'
import { logger as baseLogger } from '@/lib/logger'
import { ensureMockUser } from '@/lib/mock-user'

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

/**
 * Higher-Order Function: Wrap API route handlers with authentication
 *
 * MODIFIED: Skips NextAuth check and uses mock user.
 */
export function withAuth<T = unknown>(handler: AuthenticatedHandler<T>) {
  return async (req: NextRequest, context: RouteContext): Promise<NextResponse<T>> => {
    const startTime = Date.now()

    try {
      // Ensure mock user exists (Lazy creation)
      const mockUser = await ensureMockUser()

      const session: AuthSession = {
        user: {
            id: mockUser.id,
            name: mockUser.name
        }
      }

      // Log "authentication"
      const duration = Date.now() - startTime
      logger.debug(
        `Auth BYPASSED: ${req.method} ${req.nextUrl.pathname} | User: ${session.user.id} (${duration}ms)`
      )

      // Call the original handler with verified session
      return await handler(req, context, session)
    } catch (error) {
      const duration = Date.now() - startTime
      logger.error(
        `Auth error: ${req.method} ${req.nextUrl.pathname} (${duration}ms) - ${error}`
      )

      // Check if error is already a NextResponse (from handler)
      if (error instanceof NextResponse) {
        throw error
      }

      return NextResponse.json({ error: 'Internal server error' }, { status: 500 }) as NextResponse<
        T
      >
    }
  }
}

/**
 * Manual auth check: Returns session or throws 401 response
 */
export async function requireAuth(req: NextRequest): Promise<AuthSession> {
    const mockUser = await ensureMockUser()
    logger.debug(`Authenticated (BYPASSED): ${req.method} ${req.nextUrl.pathname} | User: ${mockUser.id}`)
    return { user: { id: mockUser.id, name: mockUser.name } }
}

/**
 * Optional auth check: Returns session or null (no error)
 */
export async function optionalAuth(): Promise<AuthSession | null> {
    const mockUser = await ensureMockUser()
    return { user: { id: mockUser.id, name: mockUser.name } }
}

// ... verifyProjectAccess and others remain the same as they depend on userId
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
