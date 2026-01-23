import type { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'

import { withAuth } from '@/lib/api-auth'
import { prisma } from '@/lib/db'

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
    console.error('Error fetching project:', error)
    return NextResponse.json({ error: 'Failed to fetch project details' }, { status: 500 })
  }
})

/**
 * DELETE /api/projects/[id]
 * Delete a project (mark as TERMINATING)
 */
export const DELETE = withAuth<any>(
  async (_req, context, session) => {
    const resolvedParams = await context.params
    const projectId = Array.isArray(resolvedParams.id) ? resolvedParams.id[0] : resolvedParams.id

    try {
      // Verify project ownership
      const project = await prisma.project.findFirst({
        where: {
          id: projectId,
          userId: session.user.id,
        },
      })

      if (!project) {
        return NextResponse.json({ error: 'Project not found' }, { status: 404 })
      }

      // Mark resources as TERMINATING
      await prisma.$transaction(async (tx) => {
        // Mark sandboxes as TERMINATING
        await tx.sandbox.updateMany({
          where: { projectId },
          data: { status: 'TERMINATING', lockedUntil: null },
        })

        // Mark databases as TERMINATING
        await tx.database.updateMany({
          where: { projectId },
          data: { status: 'TERMINATING', lockedUntil: null },
        })

        // Mark project as TERMINATING
        await tx.project.update({
          where: { id: projectId },
          data: { status: 'TERMINATING' },
        })
      })

      return NextResponse.json(
        { success: true, message: 'Project terminating' },
        { status: 202 }
      )
    } catch (error) {
      console.error('Error deleting project:', error)
      return NextResponse.json({ error: 'Failed to delete project' }, { status: 500 })
    }
  }
)