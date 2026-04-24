import { useEffect, useState } from 'react'
import { PlusIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../api/client'

const ICONS = ['📦', '🥫', '🧴', '🍎', '🥩', '🧹', '💊', '🧺', '🐾', '🍷', '🥶', '🔧', '📚', '🎮', '🌿']
const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#3b82f6', '#8b5cf6', '#f97316', '#06b6d4', '#84cc16', '#ec4899']

function CategoryModal({ category, onClose, onDone }) {
  const [form, setForm] = useState({ name: category?.name || '', icon: category?.icon || '📦', color: category?.color || '#6366f1' })
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      if (category) {
        await api.put(`/categories/${category.id}`, form)
        toast.success('Catégorie mise à jour')
      } else {
        await api.post('/categories/', form)
        toast.success('Catégorie créée')
      }
      onDone()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6">
        <h3 className="font-semibold text-lg mb-4">{category ? 'Modifier' : 'Nouvelle catégorie'}</h3>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Nom *</label>
            <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
          </div>
          <div>
            <label className="label">Icône</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {ICONS.map(ic => (
                <button key={ic} type="button" onClick={() => setForm(f => ({ ...f, icon: ic }))}
                  className={`text-xl p-1.5 rounded-lg border-2 transition-colors ${form.icon === ic ? 'border-primary-500 bg-primary-50' : 'border-transparent hover:border-gray-200'}`}>
                  {ic}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Couleur</label>
            <div className="flex gap-2 flex-wrap mt-1">
              {COLORS.map(c => (
                <button key={c} type="button" onClick={() => setForm(f => ({ ...f, color: c }))}
                  className={`h-7 w-7 rounded-full border-2 transition-all ${form.color === c ? 'border-gray-800 scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: c }} />
              ))}
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? '...' : 'Enregistrer'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Categories() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)

  const load = () => api.get('/categories/').then(r => setCategories(r.data)).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const del = async (id) => {
    if (!confirm('Supprimer cette catégorie ?')) return
    try {
      await api.delete(`/categories/${id}`)
      toast.success('Catégorie supprimée')
      load()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur')
    }
  }

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement...</div>

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Catégories</h1>
        <button onClick={() => setModal('new')} className="btn-primary"><PlusIcon className="h-4 w-4" /> Nouvelle catégorie</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map(c => (
          <div key={c.id} className="card flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0" style={{ backgroundColor: c.color + '22' }}>
              {c.icon}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-gray-900 truncate">{c.name}</p>
              <p className="text-xs text-gray-400">{c.color}</p>
            </div>
            <div className="flex gap-1">
              <button onClick={() => setModal(c)} className="p-1.5 rounded hover:bg-gray-100 text-gray-400"><PencilIcon className="h-4 w-4" /></button>
              <button onClick={() => del(c.id)} className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-500"><TrashIcon className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
        {categories.length === 0 && <div className="col-span-3 text-center py-12 text-gray-400">Aucune catégorie</div>}
      </div>
      {modal && <CategoryModal category={modal === 'new' ? null : modal} onClose={() => setModal(null)} onDone={() => { setModal(null); load() }} />}
    </div>
  )
}
