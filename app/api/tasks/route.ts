import { NextResponse } from 'next/server';

import { verifyProjectAccessWithRelations, withAuth } from '@/lib/api-auth';
import { getK8sServiceFromSession } from '@/lib/k8s/k8s-service-helper';
import { logger as baseLogger } from '@/lib/logger';

const logger = baseLogger.child({ module: 'app/api/tasks' });

export const POST = withAuth(async (req, context, session) => {
  try {
    const { projectId, command } = await req.json();

    if (!projectId || !command) {
      return NextResponse.json(
        { error: 'Missing projectId or command' },
        { status: 400 }
      );
    }

    // Verify access
    const project = await verifyProjectAccessWithRelations(projectId, session.user.id);
    const sandbox = project.sandboxes[0];

    if (!sandbox) {
      return NextResponse.json(
        { error: 'No sandbox found for this project' },
        { status: 404 }
      );
    }

    // Get K8s service
    const k8sService = await getK8sServiceFromSession(session);
    const namespace = sandbox.k8sNamespace || k8sService.getDefaultNamespace();

    logger.info(`Executing task in sandbox ${sandbox.sandboxName}: ${command}`);

    // Execute command
    const result = await k8sService.execCommandInBackground(
      namespace,
      sandbox.sandboxName,
      command
    );

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Task execution failed' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      pid: result.pid,
      message: 'Task started successfully'
    });

  } catch (error) {
    logger.error(`Task API error: ${error}`);
    return NextResponse.json(
      { error: 'Internal server error', details: String(error) },
      { status: 500 }
    );
  }
});
