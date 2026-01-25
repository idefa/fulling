import { NextResponse } from 'next/server'
import { withAuth, verifyProjectAccessWithRelations } from '@/lib/api-auth'
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'api/sessions' })

type SessionResponse =
  | { error: string }
  | {
      status: string
      publicUrl: string
      ttydUrl: string
      fileBrowserUrl: string
      sandboxName: string
    }

export const POST = withAuth<SessionResponse>(async (req, _context, session) => {
  const body = await req.json()
  const { projectId } = body

  if (!projectId) {
    return NextResponse.json({ error: 'Project ID is required' }, { status: 400 })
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

    // Get Ingress Domain
    const ingressDomain = k8sService.getIngressDomain()
    const sandboxName = sandbox.sandboxName

    // Check status and start if needed
    let status = await k8sService.getSandboxStatus(sandbox.k8sNamespace, sandboxName)

    if (status === 'STOPPED' || status === 'STOPPING' || status === 'TERMINATED') {
      logger.info(`Starting sandbox for project ${projectId}`)
      await k8sService.startSandbox(sandbox.k8sNamespace, sandboxName)
      status = 'STARTING'
    }

    // Get TTYD Token
    const ttydEnv = project.environments.find(e => e.key === 'TTYD_ACCESS_TOKEN')
    const ttydAccessToken = ttydEnv?.value || ''

    // Construct URLs
    const baseTtydUrl = `https://${sandboxName}-ttyd.${ingressDomain}`
    let ttydUrl = baseTtydUrl
    if (ttydAccessToken) {
        const credentials = `user:${ttydAccessToken}`
        const authBase64 = Buffer.from(credentials).toString('base64')
        ttydUrl = `${baseTtydUrl}?authorization=${authBase64}`
    }

    const fileBrowserUrl = `https://${sandboxName}-filebrowser.${ingressDomain}`
    const publicUrl = `https://${sandboxName}-app.${ingressDomain}`

    return NextResponse.json({
      status,
      publicUrl,
      ttydUrl,
      fileBrowserUrl,
      sandboxName
    })
  } catch (error) {
    logger.error(`Failed to create session: ${error}`)
    return NextResponse.json(
        { error: 'Failed to create session' },
        { status: 500 }
    )
  }
})
