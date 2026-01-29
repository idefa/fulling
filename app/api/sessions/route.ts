import { NextResponse } from 'next/server'
import { withAuth, verifyProjectAccessWithRelations } from '@/lib/api-auth'
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper'

export const POST = withAuth(async (req, _context, session) => {
  const { projectId, action } = await req.json()

  if (!projectId || !action) {
    return NextResponse.json({ error: 'Missing projectId or action' }, { status: 400 })
  }

  if (action !== 'start' && action !== 'stop') {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  }

  // Verify access and get project details (needed for sandbox name)
  const project = await verifyProjectAccessWithRelations(projectId, session.user.id)

  const sandbox = project.sandboxes[0]
  if (!sandbox) {
    return NextResponse.json({ error: 'No sandbox found for project' }, { status: 404 })
  }

  try {
    const k8sService = await getK8sServiceForUser(session.user.id)

    if (action === 'start') {
      await k8sService.startSandbox(sandbox.k8sNamespace, sandbox.sandboxName)
    } else {
      await k8sService.stopSandbox(sandbox.k8sNamespace, sandbox.sandboxName)
    }

    return NextResponse.json({ success: true, message: `Sandbox ${action} triggered` })
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
})
