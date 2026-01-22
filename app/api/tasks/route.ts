import { NextResponse } from 'next/server'

import { withAuth } from '@/lib/api-auth'
import { prisma } from '@/lib/db'
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'api/tasks' })

export const POST = withAuth<any>(async (req, _context, session) => {
  try {
    const body = await req.json()
    const { projectId, command } = body

    if (!projectId) {
      return NextResponse.json({ error: 'Project ID is required' }, { status: 400 })
    }

    if (!command) {
      return NextResponse.json({ error: 'Command is required' }, { status: 400 })
    }

    // Verify project ownership and get sandbox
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

    if (sandbox.status !== 'RUNNING') {
      return NextResponse.json(
        { error: `Sandbox is not running (status: ${sandbox.status})` },
        { status: 409 }
      )
    }

    // Execute command
    try {
      const k8sService = await getK8sServiceForUser(session.user.id)
      const result = await k8sService.execCommandInBackground(
        sandbox.k8sNamespace,
        sandbox.sandboxName,
        command
      )

      if (!result.success) {
        return NextResponse.json(
          { error: `Command execution failed: ${result.error}` },
          { status: 500 }
        )
      }

      logger.info(`Command executed in sandbox ${sandbox.id}: ${command} (PID: ${result.pid})`)

      return NextResponse.json({
        message: 'Task started',
        pid: result.pid,
        sandboxId: sandbox.id,
      })
    } catch (k8sError) {
      logger.error(`K8s error executing command: ${k8sError}`)
      return NextResponse.json({ error: 'Failed to execute command on sandbox' }, { status: 500 })
    }
  } catch (error) {
    logger.error(`Error running task: ${error}`)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
})
