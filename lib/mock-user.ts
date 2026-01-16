import { prisma } from '@/lib/db';
import { AuthProvider } from '@prisma/client';

export const MOCK_USER_ID = 'mock-user-id';
export const MOCK_USER_NAME = 'Mock User';

export async function ensureMockUser() {
  // Check if user exists
  const user = await prisma.user.findUnique({
    where: { id: MOCK_USER_ID },
  });

  if (!user) {
    console.log('Creating mock user...');
    await prisma.user.create({
      data: {
        id: MOCK_USER_ID,
        name: MOCK_USER_NAME,
        identities: {
          create: {
            provider: AuthProvider.PASSWORD, // Just a placeholder
            providerUserId: 'mock-user',
            isPrimary: true,
          },
        },
      },
    });
  }

  return {
    id: MOCK_USER_ID,
    name: MOCK_USER_NAME
  };
}
