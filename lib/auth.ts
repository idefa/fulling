
// Mock implementation of auth to remove login functionality
// and always return a default user session.

import type { Session } from 'next-auth'

const MOCK_USER_ID = 'default-user'
const MOCK_USER_NAME = 'Default User'

export const mockSession: Session = {
  user: {
    id: MOCK_USER_ID,
    name: MOCK_USER_NAME,
  },
  expires: '9999-12-31T23:59:59.999Z',
}

export const auth = async (): Promise<Session | null> => {
  return mockSession
}

export const signIn = async () => {
  // No-op
  return Promise.resolve()
}

export const signOut = async () => {
  // No-op
  return Promise.resolve()
}

export const handlers = {
  GET: async (_req: Request) => {
    return Response.json(mockSession)
  },
  POST: async (_req: Request) => {
    return Response.json(mockSession)
  },
}
