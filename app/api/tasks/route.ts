import { NextResponse } from 'next/server';

import { withAuth } from '@/lib/api-auth';
import { prisma } from '@/lib/db';
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper';

type TaskResponse = { error: string } | { pid: number };

export const POST = withAuth<TaskResponse>(async (req, _context, session) => {
  try {
    const { projectId, command } = await req.json();

    if (!projectId || !command) {
      return NextResponse.json(
        { error: 'Missing projectId or command' },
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

    // 2. Get K8s Service
    const k8sService = await getK8sServiceForUser(session.user.id);

    // 3. Execute Command
    const result = await k8sService.execCommandInBackground(
      sandbox.k8sNamespace,
      sandbox.sandboxName,
      command
    );

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Failed to execute command' },
        { status: 500 }
      );
    }

    // Must check if pid exists because result.pid is optional
    if (result.pid === undefined) {
         return NextResponse.json(
        { error: 'Command executed but no PID returned' },
        { status: 500 }
      );
    }

    return NextResponse.json({ pid: result.pid });
  } catch (error) {
    return NextResponse.json(
      { error: `Internal server error: ${error}` },
      { status: 500 }
    );
  }
});
