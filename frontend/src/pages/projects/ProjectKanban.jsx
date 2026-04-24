import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PlusIcon, ArrowRightIcon } from '@heroicons/react/24/outline'
import api from '../../api/client'

const PRIORITY_COLORS = {
  low: 'bg-gray-100 text-gray-500',
  medium: 'bg-blue-100 text-blue-600',
  high: 'bg-red-100 text-red-600',
}
const PRIORITY_LABELS = { low: 'Basse', medium: 'Moyenne', high: 'Haute' }

const COLUMN_BG = {
  idea: 'bg-purple-50 border-purple-200',
  planned: 'bg-blue-50 border-blue-200',
  in_progress: 'bg-orange-50 border-orange-200',
  done: 'bg-green-50 border-green-200',
}
const COLUMN_HEADER = {
  idea: 'text-purple-700', planned: 'text-blue-700',
  in_progress: 'text-orange-700', done: 'text-green-700',
}

function ProjectCard({ project }) {
  return (
    <Link to={`/projects/${project.id}`}
      className="block bg-white rounded-xl border border-gray-200 p-3 hover:shadow-md transition-shadow mb-2">
      <div className="flex items-start justify-between gap-2 mb-2">
        <p className="text-sm font-medium text-gray-900 leading-tight">{project.title}</p>
        <span className={`text-xs px-1.5 py-0.5 rounded flex-shrink-0 ${PRIORITY_COLORS[project.priority]}`}>
          {PRIORITY_LABELS[project.priority]}
        </span>
      </div>

      {project.description && (
        <p className="text-xs text-gray-500 mb-2 line-clamp-2">{project.description}</p>
      )}

      {project.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {project.tags.slice(0, 3).map(t => (
            <span key={t.id} className="text-xs px-1.5 py-0.5 rounded-full"
              style={{ backgroundColor: t.color + '22', color: t.color }}>
              {t.name}
            </span>
          ))}
        </div>
      )}

      {project.tasks_count > 0 && (
        <div className="mt-2">
          <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
            <span>{project.tasks_done_count}/{project.tasks_count} tâches</span>
            <span>{project.progress}%</span>
          </div>
          <div className="h-1 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-primary-400 rounded-full transition-all" style={{ width: `${project.progress}%` }} />
          </div>
        </div>
      )}

      {project.due_date && (
        <p className="text-xs text-gray-400 mt-2">
          📅 {new Date(project.due_date).toLocaleDateString('fr-FR')}
        </p>
      )}
    </Link>
  )
}

export default function ProjectKanban() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/projects/kanban/').then(r => setData(r.data)).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement…</div>

  const { columns = [], stats = {} } = data

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Projets</h1>
        <div className="flex gap-2">
          <Link to="/projects/liste" className="btn-secondary text-sm">Liste</Link>
          <Link to="/projects/nouveau" className="btn-primary text-sm flex items-center gap-2">
            <PlusIcon className="h-4 w-4" /> Nouveau
          </Link>
        </div>
      </div>

      {/* Stats rapides */}
      <div className="grid grid-cols-4 gap-2 mb-6">
        {columns.map(col => (
          <div key={col.key} className={`rounded-xl border p-3 text-center ${COLUMN_BG[col.key]}`}>
            <p className={`text-xl font-bold ${COLUMN_HEADER[col.key]}`}>{stats[col.key] || 0}</p>
            <p className="text-xs text-gray-500 mt-0.5">{col.label}</p>
          </div>
        ))}
      </div>

      {/* Kanban */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {columns.map(col => (
          <div key={col.key} className={`rounded-xl border p-3 ${COLUMN_BG[col.key]}`}>
            <div className="flex items-center justify-between mb-3">
              <h2 className={`font-semibold text-sm ${COLUMN_HEADER[col.key]}`}>{col.label}</h2>
              <span className="text-xs text-gray-400 bg-white px-1.5 py-0.5 rounded-full">
                {col.projects.length}
              </span>
            </div>

            {col.projects.length === 0
              ? <p className="text-xs text-gray-400 text-center py-4">Aucun projet</p>
              : col.projects.map(p => <ProjectCard key={p.id} project={p} />)
            }

            <Link to={`/projects/nouveau?status=${col.key}`}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 mt-1 py-1 justify-center">
              <PlusIcon className="h-3.5 w-3.5" /> Ajouter
            </Link>
          </div>
        ))}
      </div>
    </div>
  )
}
