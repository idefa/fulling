import { logger as baseLogger } from '@/lib/logger'
import { MOCK_USER_ID } from './seed-mock-user'

const logger = baseLogger.child({ module: 'lib/auth' })

logger.info('Using MOCKED AUTHENTICATION')

// Mock session object
const mockSession = {
  user: {
    id: MOCK_USER_ID,
    name: 'Dev User',
    email: 'dev@example.com',
    image: null,
  },
  expires: '9999-12-31T23:59:59.999Z',
}

export const auth = async () => {
  return mockSession
}

export const signIn = async () => {
  logger.info('Mock signIn called')
}

export const signOut = async () => {
  logger.info('Mock signOut called')
}

export const handlers = {
  GET: async (req: Request) => {
    // If client asks for session, return it
    // Check if URL ends with /session or contains /session
    if (req.url.includes('/session')) {
      return Response.json(mockSession)
    }
    return new Response('OK')
  },
  POST: async () => new Response('OK'),
}

// Extend NextAuth types
import 'next-auth'
import 'next-auth/jwt'

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      name?: string | null
    }
  }

  interface User {
    id: string
    name?: string | null
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string
    name?: string | null
  }
}
