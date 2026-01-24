import { NextResponse } from 'next/server'

import { withAuth, verifyProjectAccessWithRelations } from '@/lib/api-auth'
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper'

export const POST = withAuth(async (req, _context, session) => {
  try {
    const { projectId, command } = await req.json()

    if (!projectId || !command) {
      return NextResponse.json({ error: 'Project ID and command are required' }, { status: 400 })
    }

    // Verify access
    const project = await verifyProjectAccessWithRelations(projectId, session.user.id)
    const sandbox = project.sandboxes[0]

    if (!sandbox) {
      return NextResponse.json({ error: 'Sandbox not found for project' }, { status: 404 })
    }

    if (sandbox.status !== 'RUNNING') {
         return NextResponse.json({ error: 'Sandbox is not running' }, { status: 400 })
    }

    const k8sService = await getK8sServiceForUser(session.user.id)
    const result = await k8sService.execCommandInBackground(
        sandbox.k8sNamespace,
        sandbox.sandboxName,
        command
    )

    if (!result.success) {
        return NextResponse.json({ error: result.error || 'Command failed' }, { status: 500 })
    }

    return NextResponse.json({
        success: true,
        pid: result.pid
    })

  } catch (error) {
    console.error('Error executing task:', error)
    return NextResponse.json({ error: 'Failed to execute task' }, { status: 500 })
  }
})
