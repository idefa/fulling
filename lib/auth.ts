/**
 * Mock Authentication for Minimal Project Management
 *
 * Replaces NextAuth with a hardcoded default user session.
 */

const MOCK_USER = {
  id: 'default-user',
  name: 'Default User',
}

export const auth = async () => {
  return {
    user: MOCK_USER,
  }
}

// Dummy handlers to prevent import errors, though they shouldn't be used
export const handlers = {
  GET: async () => new Response('Auth bypassed', { status: 200 }),
  POST: async () => new Response('Auth bypassed', { status: 200 }),
}

export const signIn = async () => {
  console.log('Mock signIn called')
  return Promise.resolve()
}

export const signOut = async () => {
  console.log('Mock signOut called')
  return Promise.resolve()
}
