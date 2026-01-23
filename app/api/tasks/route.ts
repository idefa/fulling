import { NextResponse } from 'next/server';
import { withAuth, verifyProjectAccessWithRelations } from '@/lib/api-auth';
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper';

export const POST = withAuth<any>(async (req, context, session) => {
  const body = await req.json();
  const { projectId, command } = body;

  if (!projectId || !command) {
    return NextResponse.json({ error: 'Project ID and command are required' }, { status: 400 });
  }

  // Verify project
  const project = await verifyProjectAccessWithRelations(projectId, session.user.id);
  const sandbox = project.sandboxes[0];

  if (!sandbox) {
    return NextResponse.json({ error: 'No sandbox found' }, { status: 404 });
  }

  // Get K8s service (will use default if configured)
  const k8sService = await getK8sServiceForUser(session.user.id);

  // Execute command
  const result = await k8sService.execCommandInBackground(
    sandbox.k8sNamespace,
    sandbox.sandboxName,
    command
  );

  if (!result.success) {
    return NextResponse.json({ error: result.error || 'Command execution failed' }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    pid: result.pid,
    message: 'Task started'
  });
});
