import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/auth' })

// Mock authentication for minimized project management
// Bypassing NextAuth completely for this minimized branch

// Mock session
const MOCK_SESSION = {
  user: {
    id: 'default-user',
    name: 'Default User',
  },
  expires: '9999-12-31T23:59:59.999Z',
}

export const auth = async () => {
  return MOCK_SESSION
}

export const signIn = async () => {
  logger.info('Mock signIn called - no-op')
}

export const signOut = async () => {
  logger.info('Mock signOut called - no-op')
}

export const handlers = {
  GET: async () => new Response('Auth is disabled', { status: 200 }),
  POST: async () => new Response('Auth is disabled', { status: 200 }),
}

// Extend NextAuth types (keeping this for compatibility with other files using types)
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

// These imports are needed for the type augmentation to work correctly
import 'next-auth/jwt'

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string
    name?: string | null
  }
}
