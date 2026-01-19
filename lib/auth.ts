import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'lib/auth' })

logger.warn('USING MOCKED AUTHENTICATION')

const MOCK_SESSION = {
  user: {
    id: 'default-user',
    name: 'Default User',
    email: 'default@example.com',
  },
  expires: '9999-12-31T23:59:59.999Z',
}

export const handlers = {
  GET: (req: Request) => {
    return Response.json(MOCK_SESSION)
  },
  POST: (req: Request) => new Response('Auth is mocked', { status: 200 }),
}

export async function signIn() {
  logger.info('Mock signIn called')
  return Promise.resolve()
}

export async function signOut() {
  logger.info('Mock signOut called')
  return Promise.resolve()
}

export async function auth() {
  return MOCK_SESSION
}
