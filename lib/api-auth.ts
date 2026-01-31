/**
 * API Authentication Utilities
 *
 * Unified authentication helpers for Next.js 15 App Router API routes
 *
 * MODIFIED: Authentication is bypassed for minimal project management mode.
 * Always returns a default user session.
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

// Default User Constants
const DEFAULT_USER = {
  id: 'default-user',
  name: 'Default User',
}

const DEFAULT_SESSION: AuthSession = {
  user: DEFAULT_USER,
}

// Singleton promise to ensure we only check/create once per cold start to reduce DB load
let defaultUserPromise: Promise<void> | null = null;

/**
 * Ensure the default user exists in the database
 */
async function ensureDefaultUser() {
  if (!defaultUserPromise) {
    defaultUserPromise = (async () => {
      try {
        await prisma.user.upsert({
          where: { id: DEFAULT_USER.id },
          update: {},
          create: {
            id: DEFAULT_USER.id,
            name: DEFAULT_USER.name,
          },
        });
        logger.info('Default user ensured in database');
      } catch (error) {
        logger.error(`Failed to ensure default user: ${error}`);
        // Reset promise so we try again next time if it failed
        defaultUserPromise = null;
        throw error;
      }
    })();
  }
  return defaultUserPromise;
}

/**
 * Higher-Order Function: Wrap API route handlers with authentication
 *
 * MODIFIED: Bypasses real auth and injects default user.
 *
 * @param handler - Your route handler function
 * @returns Wrapped handler that provides default session
 */
export function withAuth<T = unknown>(handler: AuthenticatedHandler<T>) {
  return async (req: NextRequest, context: RouteContext): Promise<NextResponse<T>> => {
    const startTime = Date.now()

    try {
      // AUTH BYPASS: Ensure default user exists
      await ensureDefaultUser()

      const session = DEFAULT_SESSION

      // Log successful authentication (mock)
      const duration = Date.now() - startTime
      logger.debug(
        `Auth Bypassed (Default User): ${req.method} ${req.nextUrl.pathname} | User: ${session.user.id} (${duration}ms)`
      )

      // Call the original handler with verified session
      return await handler(req, context, session as AuthSession)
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
 *
 * MODIFIED: Always returns default session.
 *
 * @param req - Next.js request object (for logging)
 * @returns Verified session
 */
export async function requireAuth(req: NextRequest): Promise<AuthSession> {
  await ensureDefaultUser()
  const session = DEFAULT_SESSION

  logger.debug(`Authenticated (Bypassed): ${req.method} ${req.nextUrl.pathname} | User: ${session.user.id}`)

  return session as AuthSession
}

/**
 * Optional auth check: Returns session or null (no error)
 *
 * MODIFIED: Always returns default session.
 *
 * @returns Session
 */
export async function optionalAuth(): Promise<AuthSession | null> {
  await ensureDefaultUser()
  return DEFAULT_SESSION
}

/**
 * Business logic helper: Verify user owns a project
 *
 * This combines authentication with ownership verification.
 * Commonly used pattern in this codebase.
 *
 * Example usage:
 * ```typescript
 * export const GET = withAuth(async (req, context, session) => {
 *   const { id } = await context.params
 *
 *   // Check if user owns this project
 *   const project = await verifyProjectAccess(id, session.user.id)
 *
 *   // project is guaranteed to exist and belong to the user
 *   return NextResponse.json(project)
 * })
 * ```
 *
 * @param projectId - Project ID to verify
 * @param userId - User ID from session
 * @returns Project if user has access
 * @throws NextResponse with 404 if project not found or access denied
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
 *
 * Same as verifyProjectAccess but includes common relations.
 *
 * @param projectId - Project ID to verify
 * @param userId - User ID from session
 * @returns Project with sandboxes and environment variables
 * @throws NextResponse with 404 if project not found or access denied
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
 *
 * This verifies that the user has access to the sandbox (through project ownership).
 *
 * Example usage:
 * ```typescript
 * export const GET = withAuth(async (req, context, session) => {
 *   const { id } = await context.params
 *
 *   // Check if user owns this sandbox
 *   const sandbox = await verifySandboxAccess(id, session.user.id)
 *
 *   // sandbox is guaranteed to exist and belong to the user
 *   return NextResponse.json(sandbox)
 * })
 * ```
 *
 * @param sandboxId - Sandbox ID to verify
 * @param userId - User ID from session
 * @returns Sandbox if user has access
 * @throws NextResponse with 404 if sandbox not found or access denied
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
