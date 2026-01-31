import { NextResponse } from 'next/server';

import { verifyProjectAccessWithRelations, withAuth } from '@/lib/api-auth';
import { getK8sServiceFromSession } from '@/lib/k8s/k8s-service-helper';
import { logger as baseLogger } from '@/lib/logger';

const logger = baseLogger.child({ module: 'app/api/sessions' });

export const POST = withAuth(async (req, context, session) => {
  try {
    const { projectId, action } = await req.json();

    if (!projectId || !action) {
      return NextResponse.json(
        { error: 'Missing projectId or action' },
        { status: 400 }
      );
    }

    if (!['start', 'stop'].includes(action)) {
      return NextResponse.json(
        { error: 'Invalid action. Must be "start" or "stop"' },
        { status: 400 }
      );
    }

    // Verify access and get project with sandboxes
    const project = await verifyProjectAccessWithRelations(projectId, session.user.id);

    // Get the sandbox (assuming one per project for now)
    const sandbox = project.sandboxes[0];
    if (!sandbox) {
      return NextResponse.json(
        { error: 'No sandbox found for this project' },
        { status: 404 }
      );
    }

    // Get Kubernetes service
    const k8sService = await getK8sServiceFromSession(session);
    const namespace = sandbox.k8sNamespace || k8sService.getDefaultNamespace();

    logger.info(`Session action: ${action} for sandbox ${sandbox.sandboxName} (Project: ${project.name})`);

    if (action === 'start') {
      await k8sService.startSandbox(namespace, sandbox.sandboxName);
    } else {
      await k8sService.stopSandbox(namespace, sandbox.sandboxName);
    }

    // Get updated status
    const status = await k8sService.getSandboxStatus(namespace, sandbox.sandboxName);

    return NextResponse.json({
      success: true,
      status,
      sandbox: {
        name: sandbox.name,
        sandboxName: sandbox.sandboxName,
        publicUrl: sandbox.publicUrl,
        ttydUrl: sandbox.ttydUrl,
        fileBrowserUrl: sandbox.fileBrowserUrl
      }
    });

  } catch (error) {
    logger.error(`Session API error: ${error}`);
    return NextResponse.json(
      { error: 'Internal server error', details: String(error) },
      { status: 500 }
    );
  }
});
