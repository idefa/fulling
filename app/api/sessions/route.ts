import { NextResponse } from 'next/server';

import { withAuth } from '@/lib/api-auth';
import { prisma } from '@/lib/db';
import { emit, Events } from '@/lib/events/sandbox/bus';
import { updateSandboxStatus } from '@/lib/repo/sandbox';

type SessionResponse = { error: string } | { success: boolean; status: string };

export const POST = withAuth<SessionResponse>(async (req, _context, session) => {
  try {
    const { projectId, action } = await req.json();

    if (!projectId || !['start', 'stop'].includes(action)) {
      return NextResponse.json(
        { error: 'Missing projectId or invalid action (must be start or stop)' },
        { status: 400 }
      );
    }

    // 1. Get Project and Sandbox
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        userId: session.user.id,
      },
      include: {
        sandboxes: true,
      },
    });

    if (!project || project.sandboxes.length === 0) {
      return NextResponse.json(
        { error: 'Project or sandbox not found' },
        { status: 404 }
      );
    }

    const sandbox = project.sandboxes[0];

    // 2. Get User (needed for event payload)
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // 3. Trigger Action
    if (action === 'start') {
      // Optimistic update
      await updateSandboxStatus(sandbox.id, 'STARTING');

      emit(Events.StartSandbox, {
        user,
        project,
        sandbox: { ...sandbox, status: 'STARTING' }, // Update status in payload
      });
    } else {
      // stop
      await updateSandboxStatus(sandbox.id, 'STOPPING');

      emit(Events.StopSandbox, {
        user,
        project,
        sandbox: { ...sandbox, status: 'STOPPING' }, // Update status in payload
      });
    }

    return NextResponse.json({
      success: true,
      status: action === 'start' ? 'STARTING' : 'STOPPING'
    });

  } catch (error) {
    return NextResponse.json(
      { error: `Internal server error: ${error}` },
      { status: 500 }
    );
  }
});
