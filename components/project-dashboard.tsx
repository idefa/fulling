'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Play, Square, Terminal, FolderOpen, Trash2, Command, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

// Minimal types to avoid importing large Prisma types in client component
interface ProjectData {
  id: string;
  name: string;
  description: string | null;
  sandboxes: any[];
  environments: any[];
}

interface ProjectDashboardProps {
  project: ProjectData;
  ingressDomain: string;
}

export function ProjectDashboard({ project, ingressDomain }: ProjectDashboardProps) {
  const router = useRouter();
  const sandbox = project.sandboxes[0];
  const [taskCommand, setTaskCommand] = useState('');
  const [taskOutput, setTaskOutput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Helper to get environment variable value
  const getEnvValue = (key: string) => {
    return project.environments.find((e: any) => e.key === key)?.value || '';
  };

  // Construct URLs
  const sandboxName = sandbox?.sandboxName;
  const ttydToken = getEnvValue('TTYD_ACCESS_TOKEN');

  const getTtydUrl = () => {
    if (!sandboxName) return '#';
    const base = `https://${sandboxName}-ttyd.${ingressDomain}`;
    if (ttydToken) {
      const credentials = `user:${ttydToken}`;
      const authBase64 = btoa(credentials);
      return `${base}?authorization=${authBase64}`;
    }
    return base;
  };

  const getFileBrowserUrl = () => {
    if (!sandboxName) return '#';
    return `https://${sandboxName}-filebrowser.${ingressDomain}`;
  };

  // Actions
  const handleSessionAction = async (action: 'start' | 'stop') => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: project.id, action }),
      });
      if (!res.ok) throw new Error('Action failed');
      router.refresh();
      alert(`Sandbox ${action} triggered!`);
    } catch (error) {
      alert('Failed to trigger action');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRunTask = async () => {
    if (!taskCommand) return;
    setIsLoading(true);
    setTaskOutput('Running...');
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: project.id, command: taskCommand }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setTaskOutput(`Task started! PID: ${data.pid}`);
    } catch (error) {
      setTaskOutput(`Error: ${(error as Error).message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this project?')) return;
    setIsLoading(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/delete`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Delete failed');
      router.push('/projects');
    } catch (error) {
      alert('Failed to delete project');
      setIsLoading(false);
    }
  };

  if (!sandbox) {
    return <div className="p-8 text-center">No sandbox found for this project.</div>;
  }

  const fbUsername = getEnvValue('FILE_BROWSER_USERNAME');
  const fbPassword = getEnvValue('FILE_BROWSER_PASSWORD');

  return (
    <div className="container mx-auto p-6 max-w-5xl space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
          <p className="text-muted-foreground">{project.description || 'Minimal Project Management'}</p>
        </div>
        <div className="flex items-center gap-2">
           <Badge variant={sandbox.status === 'RUNNING' ? 'default' : 'secondary'} className="text-sm px-3 py-1">
             {sandbox.status}
           </Badge>
           <Button variant="destructive" size="sm" onClick={handleDelete} disabled={isLoading}>
             <Trash2 className="w-4 h-4 mr-2" />
             Delete
           </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Control Panel */}
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle>Controls</CardTitle>
            <CardDescription>Manage your sandbox session</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Button
                onClick={() => handleSessionAction('start')}
                disabled={isLoading}
                className="w-full"
                variant="outline"
              >
                <Play className="w-4 h-4 mr-2 text-green-600" /> Start
              </Button>
              <Button
                onClick={() => handleSessionAction('stop')}
                disabled={isLoading}
                className="w-full"
                variant="outline"
              >
                <Square className="w-4 h-4 mr-2 text-red-600" /> Stop
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Access Links */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Access</CardTitle>
            <CardDescription>Connect to your environment</CardDescription>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            <a href={getTtydUrl()} target="_blank" rel="noopener noreferrer" className="block">
              <div className="border rounded-lg p-4 hover:bg-accent transition-colors flex items-center justify-between group">
                <div className="flex items-center gap-3">
                  <div className="bg-primary/10 p-2 rounded-md">
                    <Terminal className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <div className="font-medium">Terminal (TTYD)</div>
                    <div className="text-xs text-muted-foreground">Access CLI & Claude</div>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
              </div>
            </a>

            <a href={getFileBrowserUrl()} target="_blank" rel="noopener noreferrer" className="block">
              <div className="border rounded-lg p-4 hover:bg-accent transition-colors flex items-center justify-between group">
                <div className="flex items-center gap-3">
                  <div className="bg-primary/10 p-2 rounded-md">
                    <FolderOpen className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <div className="font-medium">File Browser</div>
                    <div className="text-xs text-muted-foreground">Manage files</div>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
              </div>
            </a>
          </CardContent>
           <CardFooter className="bg-muted/50 text-xs text-muted-foreground py-3">
              FileBrowser Creds: {fbUsername} / {fbPassword}
           </CardFooter>
        </Card>
      </div>

      {/* Task Runner */}
      <Card>
        <CardHeader>
          <CardTitle>Task Runner</CardTitle>
          <CardDescription>Execute commands in your sandbox background</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="relative flex-1">
              <Command className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="npm install, echo 'hello', etc."
                className="pl-9 font-mono"
                value={taskCommand}
                onChange={(e) => setTaskCommand(e.target.value)}
              />
            </div>
            <Button onClick={handleRunTask} disabled={isLoading || !taskCommand}>
              Run Task
            </Button>
          </div>

          {taskOutput && (
            <div className="mt-4 p-4 bg-black/90 text-green-400 font-mono text-sm rounded-md overflow-x-auto whitespace-pre-wrap">
              {taskOutput}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
