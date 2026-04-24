import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom'
import { ArrowLeftIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../../api/client'

const STATUTS = [
  ['idea', 'Idée'], ['planned', 'Planifié'], ['in_progress', 'En cours'],
  ['done', 'Terminé'], ['archived', 'Archivé'],
]
const PRIORITIES = [['low', 'Basse'], ['medium', 'Moyenne'], ['high', 'Haute']]

const EMPTY = { title: '', description: '', status: 'idea', priority: 'medium', due_date: '', tag_ids: [] }

export default function ProjectForm() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const isEdit = !!id
  const navigate = useNavigate()
  const [form, setForm] = useState({ ...EMPTY, status: searchParams.get('status') || 'idea' })
  const [tags, setTags] = useState([])
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api.get('/tags/').then(r => setTags(r.data.results || r.data))
    if (!isEdit) return
    api.get(`/projects/${id}/`).then(r => {
      const d = r.data
      setForm({
        title: d.title || '',
        description: d.description || '',
        status: d.status || 'idea',
        priority: d.priority || 'medium',
        due_date: d.due_date || '',
        tag_ids: d.tags?.map(t => t.id) || [],
      })
    }).finally(() => setLoading(false))
  }, [id])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const toggleTag = (tagId) => {
    setForm(f => ({
      ...f,
      tag_ids: f.tag_ids.includes(tagId)
        ? f.tag_ids.filter(id => id !== tagId)
        : [...f.tag_ids, tagId],
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) { toast.error('Le titre est requis'); return }
    setSaving(true)
    const payload = { ...form, due_date: form.due_date || null }
    try {
      if (isEdit) {
        await api.patch(`/projects/${id}/`, payload)
        toast.success('Projet mis à jour')
        navigate(`/projects/${id}`)
      } else {
        const r = await api.post('/projects/', payload)
        toast.success('Projet créé')
        navigate(`/projects/${r.data.id}`)
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur lors de la sauvegarde')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement…</div>

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link to={isEdit ? `/projects/${id}` : '/projects'}
          className="p-2 rounded-lg hover:bg-gray-100 text-gray-400">
          <ArrowLeftIcon className="h-5 w-5" />
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">
          {isEdit ? 'Modifier le projet' : 'Nouveau projet'}
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-4">
        <div>
          <label className="form-label">Titre *</label>
          <input type="text" className="form-input" value={form.title}
            onChange={e => set('title', e.target.value)} required autoFocus />
        </div>

        <div>
          <label className="form-label">Description</label>
          <textarea className="form-input" rows={3} value={form.description}
            onChange={e => set('description', e.target.value)} placeholder="Décrivez votre projet…" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="form-label">Statut</label>
            <select className="form-input" value={form.status} onChange={e => set('status', e.target.value)}>
              {STATUTS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Priorité</label>
            <select className="form-input" value={form.priority} onChange={e => set('priority', e.target.value)}>
              {PRIORITIES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="form-label">Date d'échéance</label>
          <input type="date" className="form-input" value={form.due_date}
            onChange={e => set('due_date', e.target.value)} />
        </div>

        {tags.length > 0 && (
          <div>
            <label className="form-label">Tags</label>
            <div className="flex flex-wrap gap-2">
              {tags.map(t => (
                <button key={t.id} type="button" onClick={() => toggleTag(t.id)}
                  className={`text-sm px-3 py-1 rounded-full border-2 transition-all ${
                    form.tag_ids.includes(t.id) ? 'border-current' : 'border-transparent opacity-50 hover:opacity-75'
                  }`}
                  style={{ backgroundColor: t.color + '22', color: t.color, borderColor: form.tag_ids.includes(t.id) ? t.color : 'transparent' }}>
                  {t.name}
                </button>
              ))}
            </div>
            <Link to="/projects/tags" className="text-xs text-primary-600 hover:underline mt-1 inline-block">
              Gérer les tags →
            </Link>
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={saving} className="btn-primary flex-1">
            {saving ? 'Enregistrement…' : isEdit ? 'Mettre à jour' : 'Créer le projet'}
          </button>
          <Link to={isEdit ? `/projects/${id}` : '/projects'} className="btn-secondary">Annuler</Link>
        </div>
      </form>
    </div>
  )
}
