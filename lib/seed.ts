import fs from 'fs';
import { prisma } from '@/lib/db';
import { logger as baseLogger } from '@/lib/logger';

const logger = baseLogger.child({ module: 'lib/seed' });

export async function seed() {
  logger.info('Seeding default user...');

  const userId = 'default-user';

  // Create User
  await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: {
      id: userId,
      name: 'Default User',
    },
  });

  // Create Identity (Password)
  await prisma.userIdentity.upsert({
    where: {
      unique_provider_user: {
        provider: 'PASSWORD',
        providerUserId: 'default-user',
      }
    },
    update: {},
    create: {
      userId,
      provider: 'PASSWORD',
      providerUserId: 'default-user',
      isPrimary: true,
      metadata: {},
    }
  });

  // Handle Kubeconfig
  let kubeconfig = process.env.KUBECONFIG_CONTENT;
  if (!kubeconfig && process.env.KUBECONFIG) {
    try {
        if (fs.existsSync(process.env.KUBECONFIG)) {
            kubeconfig = fs.readFileSync(process.env.KUBECONFIG, 'utf-8');
        }
    } catch (e) {
        logger.warn(`Failed to read KUBECONFIG file: ${e}`);
    }
  }

  if (!kubeconfig) {
      logger.warn('No KUBECONFIG found in env. Using dummy config.');
      kubeconfig = `apiVersion: v1
clusters:
- cluster:
    server: https://kubernetes.default.svc
    certificate-authority-data: ==
  name: kubernetes
contexts:
- context:
    cluster: kubernetes
    user: kubernetes-admin
  name: kubernetes-admin@kubernetes
current-context: kubernetes-admin@kubernetes
kind: Config
preferences: {}
users:
- name: kubernetes-admin
  user:
    token: dummy
`;
  }

  await prisma.userConfig.upsert({
    where: {
      userId_key: {
        userId,
        key: 'KUBECONFIG',
      }
    },
    update: { value: kubeconfig },
    create: {
      userId,
      key: 'KUBECONFIG',
      value: kubeconfig,
      category: 'kc',
      isSecret: true,
    }
  });

  logger.info('Default user seeded successfully.');
}
