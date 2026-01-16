import type { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'

import { verifyProjectAccessWithRelations, withAuth } from '@/lib/api-auth'
import { prisma } from '@/lib/db'
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper'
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
 * Delete project and all related resources
 */
export const DELETE = withAuth<any>(async (_req, context, session) => {
  const resolvedParams = await context.params
  const projectId = Array.isArray(resolvedParams.id) ? resolvedParams.id[0] : resolvedParams.id

  try {
    // 1. Verify project exists and belongs to user
    const project = await verifyProjectAccessWithRelations(projectId, session.user.id)

    // 2. Get K8s service
    let k8sService
    try {
        k8sService = await getK8sServiceForUser(session.user.id)
    } catch (e) {
        logger.warn(`Could not get K8s service for user ${session.user.id}, skipping resource deletion: ${e}`)
    }

    if (k8sService) {
        // 3. Delete resources
        // Delete databases
        for (const db of project.databases) {
            try {
                await k8sService.deleteDatabaseCluster(db.databaseName, db.k8sNamespace)
            } catch (e) {
                logger.error(`Failed to delete database ${db.databaseName}: ${e}`)
            }
        }

        // Delete sandboxes
        for (const sb of project.sandboxes) {
            try {
                await k8sService.deleteSandbox(sb.k8sNamespace, sb.sandboxName)
            } catch (e) {
                 logger.error(`Failed to delete sandbox ${sb.sandboxName}: ${e}`)
            }
        }
    }

    // 4. Delete project from DB
    await prisma.project.delete({
        where: { id: projectId }
    })

    logger.info(`Project ${projectId} deleted successfully`)
    return NextResponse.json({ success: true }, { status: 200 })
  } catch (error) {
    logger.error(`Failed to delete project: ${error}`)
    return NextResponse.json({ error: 'Failed to delete project' }, { status: 500 })
  }
})
