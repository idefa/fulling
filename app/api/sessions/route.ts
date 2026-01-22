import { NextResponse } from 'next/server'

import { withAuth } from '@/lib/api-auth'
import { prisma } from '@/lib/db'
import { logger as baseLogger } from '@/lib/logger'
import { updateProjectStatus } from '@/lib/repo/project'

const logger = baseLogger.child({ module: 'api/sessions' })

export const POST = withAuth<any>(async (req, _context, session) => {
  try {
    const body = await req.json()
    const { projectId } = body

    if (!projectId) {
      return NextResponse.json({ error: 'Project ID is required' }, { status: 400 })
    }

    // Verify project ownership
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        userId: session.user.id,
      },
      include: {
        sandboxes: true,
      },
    })

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    const sandbox = project.sandboxes[0]
    if (!sandbox) {
      return NextResponse.json({ error: 'Sandbox not found for project' }, { status: 404 })
    }

    // Check sandbox status
    if (sandbox.status === 'RUNNING') {
      return NextResponse.json({
        message: 'Session active',
        status: 'RUNNING',
        sandboxId: sandbox.id,
        urls: {
          app: sandbox.publicUrl,
          ttyd: sandbox.ttydUrl,
          fileBrowser: sandbox.fileBrowserUrl,
        },
      })
    }

    if (sandbox.status === 'STOPPED' || sandbox.status === 'STOPPING') {
      // Start the sandbox/project
      await updateProjectStatus(projectId, 'STARTING')
      return NextResponse.json({
        message: 'Session starting',
        status: 'STARTING',
        sandboxId: sandbox.id,
      })
    }

    // For other states (CREATING, STARTING, UPDATING), just return current status
    return NextResponse.json({
      message: `Session is ${sandbox.status}`,
      status: sandbox.status,
      sandboxId: sandbox.id,
    })
  } catch (error) {
    logger.error(`Error creating session: ${error}`)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
})
