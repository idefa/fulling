import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/auth' })

// Mock session for guest user
const GUEST_SESSION = {
  user: {
    id: 'guest-user',
    name: 'Guest User',
    email: 'guest@example.com',
  },
  expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
}

// Mock auth function
export const auth = async () => {
  logger.debug('Returning mock guest session')
  return GUEST_SESSION
}

// Mock handlers
export const handlers = {
  GET: async () => {
    return new Response('Mock Auth Handler', { status: 200 })
  },
  POST: async () => {
    return new Response('Mock Auth Handler', { status: 200 })
  },
}

// Mock signIn
export const signIn = async () => {
  logger.info('Mock signIn called')
  return true
}

// Mock signOut
export const signOut = async () => {
  logger.info('Mock signOut called')
  return true
}
