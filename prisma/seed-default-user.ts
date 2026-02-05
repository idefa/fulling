
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding default user...')

  const userId = 'default-user'

  // Upsert User
  const user = await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: {
      id: userId,
      name: 'Default User',
    },
  })

  console.log(`User created/found: ${user.id}`)

  // Upsert Identity (mock password provider)
  await prisma.userIdentity.upsert({
    where: {
      unique_provider_user: {
        provider: 'PASSWORD',
        providerUserId: 'default-user',
      },
    },
    update: {},
    create: {
      userId: user.id,
      provider: 'PASSWORD',
      providerUserId: 'default-user',
      isPrimary: true,
      metadata: {},
    },
  })

  console.log('Identity created/found.')
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
