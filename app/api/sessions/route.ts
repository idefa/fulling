import { NextResponse } from 'next/server'
import { withAuth } from '@/lib/api-auth'
import { updateProjectStatus } from '@/lib/repo/project'

export const POST = withAuth(async (req, context, session) => {
  const body = await req.json()
  const { projectId } = body

  if (!projectId) {
    return NextResponse.json({ error: 'projectId is required' }, { status: 400 })
  }

  // Trigger start (idempotent)
  // This sets the status to STARTING, which the background job picks up
  // to scale the StatefulSet to 1 replica
  await updateProjectStatus(projectId, 'STARTING')

  return NextResponse.json({
    success: true,
    projectId,
    status: 'STARTING',
    message: 'Session start requested'
  })
})
