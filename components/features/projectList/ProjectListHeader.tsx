/**
 * ProjectListHeader Component
 *
 * Header bar for projects page
 *
 * MODIFIED: Removed Settings button for minimal project management mode.
 */

'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';

import CreateProjectDialog from '@/components/dialog/create-project-dialog';
import { Button } from '@/components/ui/button';

const ProjectListHeader = () => {
  const [showCreateProject, setShowCreateProject] = useState(false);

  return (
    <>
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

      {/* Create Project Dialog */}
      <CreateProjectDialog open={showCreateProject} onOpenChange={setShowCreateProject} />
    </>
  );
};

ProjectListHeader.displayName = 'ProjectListHeader';

export default ProjectListHeader;
