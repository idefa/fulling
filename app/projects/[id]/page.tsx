import { ProjectDashboard } from '@/components/project-dashboard';
import { prisma } from '@/lib/db';
import { getK8sServiceForUser } from '@/lib/k8s/k8s-service-helper';
import { auth } from '@/lib/auth';

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();

  // Auth bypass: Use session user ID or fallback to default-user
  const userId = session?.user?.id || 'default-user';

  const project = await prisma.project.findFirst({
    where: { id, userId: userId },
    include: { sandboxes: true, environments: true }
  });

  if (!project) {
    return <div className="p-10 text-center">Project not found</div>;
  }

  let domain = 'localhost';
  try {
    const k8sService = await getK8sServiceForUser(userId);
    domain = k8sService.getIngressDomain();
  } catch (error) {
    console.error('Failed to get k8s service:', error);
    // Fallback or show error
  }

  return <ProjectDashboard project={project} ingressDomain={domain} />;
}
