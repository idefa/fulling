'use client'

import { useState } from 'react'
import { useProject } from '@/hooks/use-project'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { toast } from 'sonner'

interface ProjectDashboardProps {
  projectId: string
}

export default function ProjectDashboard({ projectId }: ProjectDashboardProps) {
  const { data: project, isLoading } = useProject(projectId)
  const [taskCommand, setTaskCommand] = useState('')
  const [taskResult, setTaskResult] = useState<any>(null)

  if (isLoading) return <div className="p-8">Loading...</div>
  if (!project) return <div className="p-8">Project not found</div>

  const sandbox = project.sandboxes && project.sandboxes.length > 0 ? project.sandboxes[0] : null
  const isRunning = project.status === 'RUNNING'

  const handleStartSession = async () => {
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      })
      const data = await res.json()
      if (data.success) {
        toast.success('Session start requested')
      } else {
        toast.error(data.error || 'Failed to start')
      }
    } catch (e) {
      toast.error('Failed to start session')
    }
  }

  const handleRunTask = async () => {
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, command: taskCommand }),
      })
      const data = await res.json()
      setTaskResult(data)
      if (data.success) {
        toast.success(`Task started PID: ${data.pid}`)
      } else {
        toast.error(data.error || 'Failed to run task')
      }
    } catch (e) {
      toast.error('Failed to run task')
    }
  }

  return (
    <div className="p-8 space-y-6 h-full overflow-y-auto">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">{project.name}</h1>
        <div className="flex gap-2">
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                project.status === 'RUNNING' ? 'bg-green-100 text-green-800' :
                project.status === 'STOPPED' ? 'bg-gray-100 text-gray-800' :
                'bg-yellow-100 text-yellow-800'
            }`}>
                {project.status}
            </span>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
            <CardHeader><CardTitle>Session Control</CardTitle></CardHeader>
            <CardContent>
                <div className="space-y-4">
                    {project.status !== 'RUNNING' && project.status !== 'STARTING' && (
                        <Button onClick={handleStartSession}>Start Session</Button>
                    )}
                    {project.status === 'STARTING' && (
                        <div className="text-yellow-600 animate-pulse">Starting session...</div>
                    )}
                    {isRunning && sandbox && (
                        <div className="space-y-4">
                            <div>
                              <h3 className="font-semibold mb-2">Access Links:</h3>
                              <ul className="list-disc pl-5 space-y-1">
                                  {sandbox.publicUrl && (
                                      <li><a href={sandbox.publicUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">App (Port 3000)</a></li>
                                  )}
                                  {sandbox.ttydUrl && (
                                      <li><a href={sandbox.ttydUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">Terminal (ttyd)</a></li>
                                  )}
                                  {sandbox.fileBrowserUrl && (
                                      <li><a href={sandbox.fileBrowserUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">File Browser</a></li>
                                  )}
                              </ul>
                            </div>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>

        <Card>
            <CardHeader><CardTitle>Run Task</CardTitle></CardHeader>
            <CardContent>
                <div className="flex gap-2">
                    <Input
                        placeholder="Command (e.g. ls -la)"
                        value={taskCommand}
                        onChange={e => setTaskCommand(e.target.value)}
                    />
                    <Button onClick={handleRunTask} disabled={!isRunning}>Run</Button>
                </div>
                {taskResult && (
                    <div className="mt-4 p-2 bg-gray-100 rounded text-xs font-mono overflow-auto max-h-40">
                        {JSON.stringify(taskResult, null, 2)}
                    </div>
                )}
            </CardContent>
        </Card>
      </div>
    </div>
  )
}
