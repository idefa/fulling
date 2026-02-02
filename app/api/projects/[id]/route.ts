import type { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'

import { withAuth } from '@/lib/api-auth'
import { prisma } from '@/lib/db'
import { logger as baseLogger } from '@/lib/logger'

const logger = baseLogger.child({ module: 'api/projects/[id]' })

type ProjectWithFullRelations = Prisma.ProjectGetPayload<{
  include: {
    sandboxes: true
    databases: true
    environments: true
  }
}>

type GetProjectResponse = { error: string } | ProjectWithFullRelations

/**
 * GET /api/projects/[id]
 * Get project details with sandboxes and databases
 */
export const GET = withAuth<GetProjectResponse>(async (_req, context, session) => {
  const resolvedParams = await context.params
  const projectId = Array.isArray(resolvedParams.id) ? resolvedParams.id[0] : resolvedParams.id

  try {
    // Verify project access and get full project data
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        userId: session.user.id,
      },
      include: {
        sandboxes: {
          orderBy: { createdAt: 'asc' },
        },
        databases: {
          orderBy: { createdAt: 'asc' },
        },
        environments: {
          orderBy: { createdAt: 'asc' },
        },
      },
    })

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    return NextResponse.json(project)
  } catch (error) {
    logger.error(`Error fetching project: ${error}`)
    return NextResponse.json({ error: 'Failed to fetch project details' }, { status: 500 })
  }
})

/**
 * DELETE /api/projects/[id]
 * Mark project and resources as TERMINATING
 */
export const DELETE = withAuth<{ success: boolean; error?: string }>(async (_req, context, session) => {
  const resolvedParams = await context.params
  const projectId = Array.isArray(resolvedParams.id) ? resolvedParams.id[0] : resolvedParams.id

  try {
    // Verify project access
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        userId: session.user.id,
      },
    })

    if (!project) {
      return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 })
    }

    // Mark as TERMINATING
    await prisma.$transaction([
      prisma.project.update({
        where: { id: projectId },
        data: { status: 'TERMINATING' },
      }),
      prisma.sandbox.updateMany({
        where: { projectId: projectId },
        data: { status: 'TERMINATING' },
      }),
      prisma.database.updateMany({
        where: { projectId: projectId },
        data: { status: 'TERMINATING' },
      }),
    ])

    logger.info(`Project marked for deletion: ${projectId} (User: ${session.user.id})`)

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error(`Error deleting project: ${error}`)
    return NextResponse.json({ success: false, error: 'Failed to delete project' }, { status: 500 })
  }
})
