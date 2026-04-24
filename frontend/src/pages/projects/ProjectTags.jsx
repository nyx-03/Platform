import { useEffect, useState } from 'react'
import { TrashIcon, PlusIcon, TagIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../../api/client'

export default function ProjectTags() {
  const [tags, setTags] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ name: '', color: '#6366f1' })
  const [saving, setSaving] = useState(false)

  const load = () => {
    api.get('/tags/').then(r => setTags(r.data.results || r.data)).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) { toast.error('Nom requis'); return }
    setSaving(true)
    try {
      const r = await api.post('/tags/', form)
      setTags(prev => [...prev, r.data].sort((a, b) => a.name.localeCompare(b.name)))
      setForm({ name: '', color: '#6366f1' })
      toast.success('Tag créé')
    } catch (err) {
      toast.error(err.response?.data?.detail || err.response?.data?.name?.[0] || 'Erreur')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id, name) => {
    if (!confirm(`Supprimer le tag "${name}" ?`)) return
    await api.delete(`/tags/${id}/`)
    setTags(prev => prev.filter(t => t.id !== id))
    toast.success('Tag supprimé')
  }

  return (
    <div className="max-w-xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
        <TagIcon className="h-6 w-6 text-gray-400" /> Tags
      </h1>

      {/* Formulaire création */}
      <div className="card mb-6">
        <h2 className="font-semibold text-gray-900 mb-3">Nouveau tag</h2>
        <form onSubmit={handleCreate} className="flex gap-3">
          <input type="color" value={form.color}
            onChange={e => setForm(f => ({ ...f, color: e.target.value }))}
            className="h-10 w-12 rounded-lg border border-gray-200 cursor-pointer p-0.5" />
          <input type="text" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            placeholder="Nom du tag" className="form-input flex-1 text-sm" required />
          <button type="submit" disabled={saving} className="btn-primary text-sm flex items-center gap-1">
            <PlusIcon className="h-4 w-4" /> Créer
          </button>
        </form>
      </div>

      {/* Liste */}
      {loading ? (
        <div className="text-center py-8 text-gray-400">Chargement…</div>
      ) : tags.length === 0 ? (
        <div className="text-center py-8 text-gray-400">
          <TagIcon className="h-10 w-10 mx-auto mb-2 opacity-30" />
          <p>Aucun tag créé</p>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          {tags.map((tag, i) => (
            <div key={tag.id}
              className={`flex items-center gap-3 px-4 py-3 ${i !== 0 ? 'border-t border-gray-50' : ''}`}>
              <span className="h-4 w-4 rounded-full flex-shrink-0" style={{ backgroundColor: tag.color }} />
              <span className="flex-1 text-sm font-medium text-gray-800">{tag.name}</span>
              {tag.project_count > 0 && (
                <span className="text-xs text-gray-400">{tag.project_count} projet{tag.project_count > 1 ? 's' : ''}</span>
              )}
              <button onClick={() => handleDelete(tag.id, tag.name)}
                className="text-gray-300 hover:text-red-400 transition-colors p-1">
                <TrashIcon className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
