import { useEffect, useState, useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftIcon, PencilIcon, TrashIcon, PlusIcon, CheckIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../../api/client'

const STATUS_LABELS = { idea: 'Idée', planned: 'Planifié', in_progress: 'En cours', done: 'Terminé', archived: 'Archivé' }
const STATUS_COLORS = {
  idea: 'bg-purple-100 text-purple-700', planned: 'bg-blue-100 text-blue-700',
  in_progress: 'bg-orange-100 text-orange-700', done: 'bg-green-100 text-green-700',
  archived: 'bg-gray-100 text-gray-500',
}
const PRIORITY_LABELS = { low: 'Basse', medium: 'Moyenne', high: 'Haute' }

export default function ProjectDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [project, setProject] = useState(null)
  const [loading, setLoading] = useState(true)
  const [newTask, setNewTask] = useState('')
  const [addingTask, setAddingTask] = useState(false)
  const taskRef = useRef()

  const load = () => {
    api.get(`/projects/${id}/`).then(r => setProject(r.data)).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [id])

  const toggleTask = async (taskId) => {
    const r = await api.post(`/tasks/${taskId}/toggle/`)
    setProject(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => t.id === taskId ? { ...t, done: r.data.done } : t),
    }))
  }

  const deleteTask = async (taskId) => {
    await api.delete(`/tasks/${taskId}/`)
    setProject(prev => ({ ...prev, tasks: prev.tasks.filter(t => t.id !== taskId) }))
  }

  const addTask = async (e) => {
    e.preventDefault()
    if (!newTask.trim()) return
    setAddingTask(true)
    try {
      const r = await api.post(`/projects/${id}/tasks/`, { title: newTask.trim() })
      setProject(prev => ({ ...prev, tasks: [...(prev.tasks || []), r.data] }))
      setNewTask('')
      taskRef.current?.focus()
    } catch {
      toast.error('Erreur lors de l\'ajout')
    } finally {
      setAddingTask(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm(`Supprimer le projet "${project.title}" ?`)) return
    await api.delete(`/projects/${id}/`)
    toast.success('Projet supprimé')
    navigate('/projects')
  }

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement…</div>
  if (!project) return <div className="text-center py-20 text-gray-400">Projet introuvable</div>

  const doneTasks = project.tasks?.filter(t => t.done).length || 0
  const totalTasks = project.tasks?.length || 0
  const progress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <Link to="/projects" className="p-2 rounded-lg hover:bg-gray-100 text-gray-400">
          <ArrowLeftIcon className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{project.title}</h1>
          {project.description && <p className="text-gray-500 mt-0.5">{project.description}</p>}
        </div>
        <div className="flex gap-2">
          <Link to={`/projects/${id}/modifier`} className="btn-secondary text-sm flex items-center gap-1">
            <PencilIcon className="h-4 w-4" /> Modifier
          </Link>
          <button onClick={handleDelete} className="btn-danger text-sm flex items-center gap-1">
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {/* Infos */}
        <div className="space-y-4">
          <div className="card">
            <div className="flex flex-wrap gap-2 mb-3">
              <span className={`text-sm px-2.5 py-1 rounded-full font-medium ${STATUS_COLORS[project.status]}`}>
                {STATUS_LABELS[project.status]}
              </span>
              <span className="text-sm px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">
                {PRIORITY_LABELS[project.priority]}
              </span>
            </div>
            {project.due_date && (
              <p className="text-sm text-gray-500">📅 {new Date(project.due_date).toLocaleDateString('fr-FR')}</p>
            )}
            {project.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-3">
                {project.tags.map(t => (
                  <span key={t.id} className="text-xs px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: t.color + '22', color: t.color }}>{t.name}</span>
                ))}
              </div>
            )}
          </div>

          {/* Changer statut */}
          <div className="card">
            <p className="text-xs text-gray-400 mb-2">Changer le statut</p>
            <div className="space-y-1">
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <button key={k} onClick={async () => {
                  const r = await api.patch(`/projects/${id}/status/`, { status: k })
                  setProject(prev => ({ ...prev, status: r.data.status }))
                  toast.success(`Statut : ${v}`)
                }}
                  className={`w-full text-left text-sm px-3 py-1.5 rounded-lg transition-colors ${project.status === k ? STATUS_COLORS[k] : 'hover:bg-gray-50 text-gray-600'}`}>
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tâches */}
        <div className="md:col-span-2 card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">
              Tâches
              {totalTasks > 0 && (
                <span className="ml-2 text-sm font-normal text-gray-400">{doneTasks}/{totalTasks} — {progress}%</span>
              )}
            </h2>
          </div>

          {totalTasks > 0 && (
            <div className="mb-4 h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-primary-400 rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}

          <div className="space-y-1 mb-4">
            {project.tasks?.length === 0 && (
              <p className="text-sm text-gray-400 py-2">Aucune tâche. Ajoutez-en une ci-dessous.</p>
            )}
            {project.tasks?.map(task => (
              <div key={task.id} className="flex items-center gap-3 py-2 group">
                <button onClick={() => toggleTask(task.id)}
                  className={`h-5 w-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                    task.done ? 'bg-primary-500 border-primary-500' : 'border-gray-300 hover:border-primary-400'
                  }`}>
                  {task.done && <CheckIcon className="h-3 w-3 text-white" />}
                </button>
                <span className={`flex-1 text-sm ${task.done ? 'line-through text-gray-400' : 'text-gray-800'}`}>
                  {task.title}
                </span>
                <button onClick={() => deleteTask(task.id)}
                  className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-400 transition-all p-1">
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={addTask} className="flex gap-2">
            <input ref={taskRef} type="text" value={newTask} onChange={e => setNewTask(e.target.value)}
              placeholder="Nouvelle tâche…" className="form-input flex-1 text-sm" />
            <button type="submit" disabled={addingTask || !newTask.trim()} className="btn-primary text-sm flex items-center gap-1">
              <PlusIcon className="h-4 w-4" /> Ajouter
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
