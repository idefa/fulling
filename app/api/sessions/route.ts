import { NextResponse } from 'next/server';
import { withAuth, verifyProjectAccessWithRelations } from '@/lib/api-auth';

export const POST = withAuth<any>(async (req, context, session) => {
  const body = await req.json();
  const { projectId } = body;

  if (!projectId) {
    return NextResponse.json({ error: 'Project ID is required' }, { status: 400 });
  }

  // Verify project access and get sandbox info
  // This ensures the project belongs to the user (default-user)
  const project = await verifyProjectAccessWithRelations(projectId, session.user.id);
  const sandbox = project.sandboxes[0]; // Assuming one sandbox per project

  if (!sandbox) {
    return NextResponse.json({ error: 'No sandbox found for project' }, { status: 404 });
  }

  // Generate a session ID
  const sessionId = crypto.randomUUID();

  return NextResponse.json({
    sessionId,
    status: 'connected',
    sandboxName: sandbox.name,
    projectId: project.id
  });
});
