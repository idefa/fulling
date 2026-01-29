import { NextResponse } from 'next/server'
import { withAuth, verifyProjectAccessWithRelations } from '@/lib/api-auth'
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper'

export const POST = withAuth(async (req, _context, session) => {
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

  try {
    const k8sService = await getK8sServiceForUser(session.user.id)

    // Check if sandbox is running first?
    // The exec command will fail if pod is not running, which is fine to catch.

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
    const errorMessage = error instanceof Error ? error.message : String(error)
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
})
