import { NextResponse } from 'next/server'

import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/auth' })

export const MOCK_USER_ID = 'default-user'
export const MOCK_USER_NAME = 'Default User'

// Mock session object
const mockSession = {
  user: {
    id: MOCK_USER_ID,
    name: MOCK_USER_NAME,
  },
  expires: '2099-01-01T00:00:00.000Z',
}

/**
 * Mock authentication handler
 * Always returns the mock session
 */
export async function auth() {
  return mockSession
}

/**
 * Mock handlers for API routes
 * Only GET and POST are required for /api/auth/[...nextauth]
 */
export const handlers = {
  GET: async () => {
    return NextResponse.json(mockSession)
  },
  POST: async () => {
    return NextResponse.json(mockSession)
  },
}

/**
 * Mock signIn function
 * In a real app, this redirects to the provider.
 * Here we just log and do nothing as we're always "signed in".
 */
export async function signIn(...args: any[]): Promise<any> {
  logger.info(`Mock signIn called with args: ${JSON.stringify(args)}`)
  // Return a success-like response for credentials/redirect:false cases
  return Promise.resolve({ ok: true, error: null, status: 200, url: null })
}

/**
 * Mock signOut function
 */
export async function signOut(...args: any[]): Promise<any> {
  logger.info(`Mock signOut called with args: ${JSON.stringify(args)}`)
  return Promise.resolve()
}
