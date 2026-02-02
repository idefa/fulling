import { NextResponse } from 'next/server'

import { verifyProjectAccess, withAuth } from '@/lib/api-auth'
import { prisma } from '@/lib/db'
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'api/sessions' })

interface SessionRequestBody {
  projectId: string
}

export const POST = withAuth(async (req, context, session) => {
  try {
    const body: SessionRequestBody = await req.json()
    const { projectId } = body

    if (!projectId) {
      return NextResponse.json({ error: 'projectId is required' }, { status: 400 })
    }

    // Verify access
    const project = await verifyProjectAccess(projectId, session.user.id)

    // Get sandbox
    const sandbox = await prisma.sandbox.findFirst({
      where: { projectId },
    })

    if (!sandbox) {
      return NextResponse.json({ error: 'Sandbox not found' }, { status: 404 })
    }

    logger.info(`Starting session (sandbox) for project ${projectId}`)

    // Start sandbox via K8s service
    const k8sService = await getK8sServiceForUser(session.user.id)
    await k8sService.startSandbox(sandbox.k8sNamespace, sandbox.sandboxName)

    return NextResponse.json({
      success: true,
      message: 'Session start triggered',
      sandboxId: sandbox.id
    })
  } catch (error) {
    logger.error(`Failed to start session: ${error}`)
    return NextResponse.json({ error: 'Failed to start session' }, { status: 500 })
  }
})
