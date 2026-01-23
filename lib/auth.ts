import { NextAuthResult } from 'next-auth';
import { NextResponse } from 'next/server';

// Mock session
const mockSession = {
  user: {
    id: 'default-user',
    name: 'Default User',
    email: 'user@example.com',
  },
  expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
};

export const handlers = {
  GET: (req: any) => NextResponse.json(mockSession),
  POST: (req: any) => NextResponse.json(mockSession),
};

export const auth = async () => {
  return mockSession;
};

export const signIn = async () => {
  return true;
};

export const signOut = async () => {
  return true;
};
