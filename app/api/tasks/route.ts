import { NextResponse } from 'next/server'

import { verifyProjectAccessWithRelations, withAuth } from '@/lib/api-auth'
import { getK8sServiceFromSession } from '@/lib/k8s/k8s-service-helper'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'api/tasks' })

type TaskResponse = { success: boolean; pid?: number } | { error: string }

export const POST = withAuth<TaskResponse>(async (req, _context, session) => {
  try {
    const { projectId, command } = await req.json()

    if (!projectId || !command) {
      return NextResponse.json({ error: 'Missing projectId or command' }, { status: 400 })
    }

    // Verify access
    const project = await verifyProjectAccessWithRelations(projectId, session.user.id)
    const sandbox = project.sandboxes[0]
    if (!sandbox) {
      return NextResponse.json({ error: 'No sandbox found for project' }, { status: 404 })
    }

    const k8sService = await getK8sServiceFromSession(session)
    const result = await k8sService.execCommandInBackground(
      sandbox.k8sNamespace,
      sandbox.sandboxName,
      command
    )

    if (!result.success) {
      return NextResponse.json({ error: result.error || 'Command failed' }, { status: 500 })
    }

    return NextResponse.json({ success: true, pid: result.pid })
  } catch (error) {
    logger.error(`Failed to execute task: ${error}`)
    return NextResponse.json({ error: 'Failed to execute task' }, { status: 500 })
  }
})
