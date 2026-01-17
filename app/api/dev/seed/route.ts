import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import fs from 'fs'
import path from 'path'
import os from 'os'
import { updateUserKubeconfig } from '@/lib/k8s/k8s-service-helper'

export async function GET() {
  const userId = 'default-user'

  try {
    // 1. Ensure user exists
    const user = await prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: {
        id: userId,
        name: 'Default User',
      }
    })

    // 2. Get Kubeconfig
    let kubeconfig = process.env.KUBECONFIG_CONTENT
    if (!kubeconfig) {
      const kubeconfigPath = process.env.KUBECONFIG || path.join(os.homedir(), '.kube', 'config')
      if (fs.existsSync(kubeconfigPath)) {
        kubeconfig = fs.readFileSync(kubeconfigPath, 'utf8')
      }
    }

    if (!kubeconfig) {
        return NextResponse.json({
            error: 'Could not find KUBECONFIG in environment or ~/.kube/config'
        }, { status: 500 })
    }

    // 3. Update User Config
    await updateUserKubeconfig(userId, kubeconfig)

    return NextResponse.json({
        success: true,
        message: 'Seeded default user and kubeconfig',
        user
    })

  } catch (error) {
    return NextResponse.json({
        error: String(error)
    }, { status: 500 })
  }
}
