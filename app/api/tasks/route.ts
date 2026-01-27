import { NextResponse } from 'next/server'
import { withAuth, verifySandboxAccess } from '@/lib/api-auth'
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper'
import { prisma } from '@/lib/db'

export const POST = withAuth(async (req, context, session) => {
  const body = await req.json()
  const { projectId, command } = body

  if (!projectId || !command) {
    return NextResponse.json({ error: 'projectId and command are required' }, { status: 400 })
  }

  // Find sandbox for project
  const sandbox = await prisma.sandbox.findFirst({
    where: { projectId },
  })

  if (!sandbox) {
    return NextResponse.json({ error: 'Sandbox not found' }, { status: 404 })
  }

  // Verify access
  await verifySandboxAccess(sandbox.id, session.user.id)

  const k8sService = await getK8sServiceForUser(session.user.id)
  const result = await k8sService.execCommandInBackground(
    sandbox.k8sNamespace,
    sandbox.sandboxName,
    command
  )

  return NextResponse.json(result)
})
