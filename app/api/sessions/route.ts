import { NextResponse } from 'next/server'

import { verifyProjectAccessWithRelations, withAuth } from '@/lib/api-auth'
import { getK8sServiceFromSession } from '@/lib/k8s/k8s-service-helper'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'api/sessions' })

type SessionResponse = { success: boolean } | { error: string }

export const POST = withAuth<SessionResponse>(async (req, _context, session) => {
  try {
    const { projectId, action } = await req.json()

    if (!projectId || !action) {
      return NextResponse.json({ error: 'Missing projectId or action' }, { status: 400 })
    }

    // Verify access
    const project = await verifyProjectAccessWithRelations(projectId, session.user.id)

    // Find the sandbox (assuming one per project for now or taking the first one)
    const sandbox = project.sandboxes[0]
    if (!sandbox) {
      return NextResponse.json({ error: 'No sandbox found for project' }, { status: 404 })
    }

    const k8sService = await getK8sServiceFromSession(session)

    if (action === 'start') {
      await k8sService.startSandbox(sandbox.k8sNamespace, sandbox.sandboxName)
    } else if (action === 'stop') {
      await k8sService.stopSandbox(sandbox.k8sNamespace, sandbox.sandboxName)
    } else {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error(`Failed to update session: ${error}`)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
})
