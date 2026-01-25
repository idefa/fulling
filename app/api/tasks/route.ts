import { NextResponse } from 'next/server'
import { withAuth, verifyProjectAccessWithRelations } from '@/lib/api-auth'
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'api/tasks' })

type TaskResponse =
  | { error: string }
  | { success: boolean; pid?: number; error?: string }

export const POST = withAuth<TaskResponse>(async (req, _context, session) => {
  const body = await req.json()
  const { projectId, command } = body

  if (!projectId || !command) {
    return NextResponse.json({ error: 'Project ID and command are required' }, { status: 400 })
  }

  try {
    // Verify access
    const project = await verifyProjectAccessWithRelations(projectId, session.user.id)

    if (!project.sandboxes || project.sandboxes.length === 0) {
      return NextResponse.json({ error: 'Sandbox not found for project' }, { status: 404 })
    }

    const sandbox = project.sandboxes[0]

    // Get K8s service
    const k8sService = await getK8sServiceForUser(session.user.id)

    // Execute command
    const result = await k8sService.execCommandInBackground(
      sandbox.k8sNamespace,
      sandbox.sandboxName,
      command
    )

    return NextResponse.json(result)
  } catch (error) {
    logger.error(`Failed to execute task: ${error}`)
    return NextResponse.json(
        { success: false, error: error instanceof Error ? error.message : String(error) },
        { status: 500 }
    )
  }
})
