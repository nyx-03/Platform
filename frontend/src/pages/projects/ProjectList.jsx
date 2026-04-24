import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PlusIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import api from '../../api/client'

const STATUS_LABELS = { idea: 'Idée', planned: 'Planifié', in_progress: 'En cours', done: 'Terminé', archived: 'Archivé' }
const STATUS_COLORS = {
  idea: 'bg-purple-100 text-purple-700', planned: 'bg-blue-100 text-blue-700',
  in_progress: 'bg-orange-100 text-orange-700', done: 'bg-green-100 text-green-700',
  archived: 'bg-gray-100 text-gray-500',
}
const PRIORITY_LABELS = { low: 'Basse', medium: 'Moyenne', high: 'Haute' }
const PRIORITY_COLORS = { low: 'text-gray-400', medium: 'text-blue-500', high: 'text-red-500' }

export default function ProjectList() {
  const [projects, setProjects] = useState([])
  const [tags, setTags] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchParams, setSearchParams] = useSearchParams()

  const status = searchParams.get('status') || ''
  const q = searchParams.get('q') || ''
  const tag = searchParams.get('tag') || ''

  useEffect(() => {
    api.get('/tags/').then(r => setTags(r.data.results || r.data))
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = {}
    if (status) params.status = status
    if (q) params.q = q
    if (tag) params.tag = tag
    api.get('/projects/', { params }).then(r => setProjects(r.data.results || r.data)).finally(() => setLoading(false))
  }, [status, q, tag])

  const setFilter = (key, val) => {
    const next = new URLSearchParams(searchParams)
    if (val) next.set(key, val); else next.delete(key)
    setSearchParams(next)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Tous les projets</h1>
        <div className="flex gap-2">
          <Link to="/projects" className="btn-secondary text-sm">Kanban</Link>
          <Link to="/projects/nouveau" className="btn-primary text-sm flex items-center gap-2">
            <PlusIcon className="h-4 w-4" /> Nouveau
          </Link>
        </div>
      </div>

      {/* Filtres */}
      <div className="card mb-4 flex flex-wrap gap-3">
        <div className="flex-1 min-w-48 relative">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input type="text" placeholder="Rechercher…" defaultValue={q}
            className="form-input pl-9 w-full text-sm"
            onKeyDown={e => e.key === 'Enter' && setFilter('q', e.target.value)}
            onBlur={e => setFilter('q', e.target.value)} />
        </div>
        <select value={status} onChange={e => setFilter('status', e.target.value)} className="form-input text-sm">
          <option value="">Tous les statuts</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {tags.length > 0 && (
          <select value={tag} onChange={e => setFilter('tag', e.target.value)} className="form-input text-sm">
            <option value="">Tous les tags</option>
            {tags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        )}
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Chargement…</div>
      ) : projects.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <p className="mb-4">Aucun projet trouvé</p>
          <Link to="/projects/nouveau" className="btn-primary text-sm">Créer un projet</Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map(p => (
            <Link key={p.id} to={`/projects/${p.id}`}
              className="card hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-2 mb-2">
                <h3 className="font-semibold text-gray-900 leading-tight">{p.title}</h3>
                <span className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${STATUS_COLORS[p.status]}`}>
                  {STATUS_LABELS[p.status]}
                </span>
              </div>

              {p.description && <p className="text-sm text-gray-500 mb-3 line-clamp-2">{p.description}</p>}

              <div className="flex flex-wrap gap-1 mb-3">
                {p.tags?.map(t => (
                  <span key={t.id} className="text-xs px-1.5 py-0.5 rounded-full"
                    style={{ backgroundColor: t.color + '22', color: t.color }}>
                    {t.name}
                  </span>
                ))}
              </div>

              <div className="flex items-center justify-between text-xs text-gray-400">
                <span className={PRIORITY_COLORS[p.priority]}>{PRIORITY_LABELS[p.priority]}</span>
                {p.tasks_count > 0 && (
                  <span>{p.tasks_done_count}/{p.tasks_count} tâches</span>
                )}
                {p.due_date && <span>📅 {new Date(p.due_date).toLocaleDateString('fr-FR')}</span>}
              </div>

              {p.tasks_count > 0 && (
                <div className="mt-2 h-1 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-primary-400 rounded-full" style={{ width: `${p.progress}%` }} />
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
