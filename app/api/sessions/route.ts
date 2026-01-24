import { NextResponse } from 'next/server'

import { withAuth, verifyProjectAccessWithRelations } from '@/lib/api-auth'
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper'
import { updateSandboxStatus } from '@/lib/repo/sandbox'
import { prisma } from '@/lib/db'

export const POST = withAuth(async (req, _context, session) => {
  try {
    const { projectId } = await req.json()

    if (!projectId) {
      return NextResponse.json({ error: 'Project ID is required' }, { status: 400 })
    }

    // Verify access
    const project = await verifyProjectAccessWithRelations(projectId, session.user.id)
    const sandbox = project.sandboxes[0] // Assuming one sandbox per project for now

    if (!sandbox) {
      return NextResponse.json({ error: 'Sandbox not found for project' }, { status: 404 })
    }

    // Check status
    let status = sandbox.status

    // If stopped, start it
    if (status === 'STOPPED' || status === 'STOPPING') {
        const k8sService = await getK8sServiceForUser(session.user.id)
        await k8sService.startSandbox(sandbox.k8sNamespace, sandbox.sandboxName)
        await updateSandboxStatus(sandbox.id, 'STARTING')
        status = 'STARTING'
    }

    // Return current info
    // The client should poll project status until it becomes RUNNING
    return NextResponse.json({
        sessionId: sandbox.id,
        status: status,
        ttydUrl: sandbox.ttydUrl,
        fileBrowserUrl: sandbox.fileBrowserUrl,
        publicUrl: sandbox.publicUrl
    })

  } catch (error) {
    console.error('Error creating session:', error)
    return NextResponse.json({ error: 'Failed to create session' }, { status: 500 })
  }
})
