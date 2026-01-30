'use client'

import { useCallback, useEffect, useState } from 'react'
import { FolderOpen, Globe, Play, Square, Terminal, Trash2 } from 'lucide-react'
import { useParams, useRouter } from 'next/navigation'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

export default function ProjectDashboard() {
  const params = useParams()
  const id = params?.id as string
  const router = useRouter()
  const [project, setProject] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [taskCmd, setTaskCmd] = useState('')
  const [taskOutput, setTaskOutput] = useState('')
  const [processing, setProcessing] = useState(false)

  const fetchProject = useCallback(() => {
    fetch(`/api/projects/${id}`)
      .then((res) => res.json())
      .then((data) => {
        setProject(data)
        setLoading(false)
      })
      .catch((err) => console.error(err))
  }, [id])

  useEffect(() => {
    if (id) fetchProject()
  }, [id, fetchProject])

  // Poll status every 5 seconds
  useEffect(() => {
    if (!id) return
    const interval = setInterval(fetchProject, 5000)
    return () => clearInterval(interval)
  }, [id, fetchProject])

  const handleSession = async (action: 'start' | 'stop') => {
    setProcessing(true)
    try {
      await fetch('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({ projectId: id, action }),
      })
      // Reload project data immediately
      fetchProject()
    } catch (e) {
      console.error(e)
    } finally {
      setProcessing(false)
    }
  }

  const handleTask = async () => {
    if (!taskCmd) return
    setTaskOutput('Running...')
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({ projectId: id, command: taskCmd }),
      })
      const data = await res.json()
      setTaskOutput(JSON.stringify(data, null, 2))
    } catch (_e) {
      setTaskOutput('Error executing command')
    }
  }

  const handleDelete = async () => {
    if (!confirm('Delete project?')) return
    await fetch(`/api/projects/${id}`, { method: 'DELETE' })
    router.push('/projects')
  }

  if (loading) return <div className="p-10">Loading...</div>
  if (!project || project.error)
    return <div className="p-10">Error loading project or Project not found</div>

  const sandbox = project.sandboxes?.[0]
  const isRunning = sandbox?.status === 'RUNNING'

  return (
    <div className="p-6 sm:p-10 max-w-5xl mx-auto space-y-6">
      <div className="flex justify-between items-center border-b pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
          <p className="text-muted-foreground">{project.description}</p>
        </div>
        <Button variant="destructive" onClick={handleDelete} className="gap-2">
          <Trash2 size={16} /> Delete Project
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Sandbox Control</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Status:</span>
              <span
                className={`font-mono font-bold px-2 py-1 rounded ${isRunning ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}
              >
                {sandbox?.status || 'N/A'}
              </span>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => handleSession('start')}
                disabled={processing || isRunning}
                className="gap-2"
              >
                <Play size={16} /> Start
              </Button>
              <Button
                variant="secondary"
                onClick={() => handleSession('stop')}
                disabled={processing || sandbox?.status === 'STOPPED'}
                className="gap-2"
              >
                <Square size={16} /> Stop
              </Button>
            </div>
          </CardContent>
        </Card>

        {sandbox && (
          <Card>
            <CardHeader>
              <CardTitle>Access Points</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <a
                href={sandbox.ttydUrl || '#'}
                target="_blank"
                className={`flex items-center gap-2 text-blue-500 hover:underline ${!isRunning && 'pointer-events-none opacity-50'}`}
              >
                <Terminal size={16} /> Terminal (ttyd)
              </a>
              <a
                href={sandbox.fileBrowserUrl || '#'}
                target="_blank"
                className={`flex items-center gap-2 text-blue-500 hover:underline ${!isRunning && 'pointer-events-none opacity-50'}`}
              >
                <FolderOpen size={16} /> File Browser
              </a>
              <a
                href={sandbox.publicUrl || '#'}
                target="_blank"
                className={`flex items-center gap-2 text-blue-500 hover:underline ${!isRunning && 'pointer-events-none opacity-50'}`}
              >
                <Globe size={16} /> Public URL (Port 3000)
              </a>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Task Runner</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={taskCmd}
              onChange={(e) => setTaskCmd(e.target.value)}
              placeholder="Command (e.g. ls -la /home/fulling)"
            />
            <Button onClick={handleTask} disabled={!isRunning}>
              Run
            </Button>
          </div>
          {taskOutput && (
            <div className="bg-slate-950 text-slate-50 p-4 rounded-md overflow-x-auto font-mono text-sm max-h-[300px]">
              <pre>{taskOutput}</pre>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
