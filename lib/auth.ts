
import { NextRequest, NextResponse } from 'next/server'

// Mock session for default user
const MOCK_SESSION = {
  user: {
    id: 'default-user',
    name: 'Default User',
    email: 'user@example.com',
  },
  expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
}

export const auth = async () => {
  return MOCK_SESSION
}

export const signIn = async (provider?: string, options?: any) => {
  return Promise.resolve({ error: undefined, ok: true })
}

export const signOut = async () => {
  return Promise.resolve()
}

export const handlers = {
  GET: async (req: NextRequest) => {
    return NextResponse.json(MOCK_SESSION)
  },
  POST: async (req: NextRequest) => {
    return NextResponse.json(MOCK_SESSION)
  },
}
