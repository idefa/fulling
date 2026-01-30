/**
 * Projects Page
 *
 * Server component that displays the list of user projects
 */

'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';

import CreateProjectDialog from '@/components/dialog/create-project-dialog';
import ProjectListContent from '@/components/features/projectList/ProjectListContent';
import { Button } from '@/components/ui/button';

export default function ProjectsPage() {
  const [showCreateProject, setShowCreateProject] = useState(false);

  return (
    <div className="flex-1 flex flex-col p-6 sm:p-10 max-w-7xl mx-auto w-full z-10 overflow-y-auto">
      {/* Header Bar - Simplified */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold">Projects</h2>
          <p className="text-muted-foreground mt-1">Manage your full-stack applications</p>
        </div>
        <div className="flex gap-3 w-full sm:w-auto items-center">
           <Button
             onClick={() => setShowCreateProject(true)}
             className="whitespace-nowrap px-4 py-2 text-sm"
           >
             <Plus size={16} />
             New Project
           </Button>
        </div>
      </div>

      <CreateProjectDialog open={showCreateProject} onOpenChange={setShowCreateProject} />

      {/* Content */}
      <ProjectListContent />
    </div>
  );
}
