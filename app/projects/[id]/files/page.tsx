'use client';

import { ExternalLink, Loader2 } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { useProject } from '@/hooks/use-project';

export default function FilesPage({ params }: { params: { id: string } }) {
  const { data: project, isLoading } = useProject(params.id);

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Project not found</p>
      </div>
    );
  }

  const sandbox = project.sandboxes?.[0];
  const fileBrowserUrl = sandbox?.fileBrowserUrl;

  if (!fileBrowserUrl) {
    return (
      <div className="flex h-full flex-col items-center justify-center space-y-4">
        <p className="text-muted-foreground">File Browser not available yet.</p>
        <p className="text-sm text-muted-foreground">
          Sandbox status: {sandbox?.status || 'Unknown'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b p-4">
        <h1 className="text-xl font-semibold">File Browser</h1>
        <Button asChild variant="outline" size="sm">
          <Link href={fileBrowserUrl} target="_blank" rel="noopener noreferrer">
            Open in New Tab <ExternalLink className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>
      <div className="flex-1 bg-muted/10">
        <iframe
          src={fileBrowserUrl}
          className="h-full w-full border-0"
          title="File Browser"
          allow="clipboard-read; clipboard-write"
        />
      </div>
    </div>
  );
}
