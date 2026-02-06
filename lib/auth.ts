import { NextResponse } from 'next/server'

// Mock session for minimized version
const MOCK_SESSION = {
  user: {
    id: 'default-user',
    name: 'Default User',
    email: 'user@example.com',
  },
  expires: '2099-01-01T00:00:00.000Z',
}

export const auth = async () => {
  return MOCK_SESSION
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const signIn = async (...args: any[]) => {
  return { ok: true, error: null, status: 200, url: null }
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const signOut = async (...args: any[]) => {
  return { ok: true, url: '/' }
}

export const handlers = {
  GET: async () => NextResponse.json(MOCK_SESSION),
  POST: async () => NextResponse.json({ ok: true }),
}
