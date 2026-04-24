import { useEffect, useState } from 'react'
import { PlusIcon, PencilIcon, TrashIcon, ShieldCheckIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../api/client'
import { useAuthStore } from '../store/authStore'

function UserModal({ user, onClose, onDone }) {
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    password: '',
    is_admin: user?.is_admin || false,
    is_active: user?.is_active ?? true,
  })
  const [loading, setLoading] = useState(false)

  const handle = (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm(f => ({ ...f, [e.target.name]: val }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const payload = { ...form }
      if (!payload.password) delete payload.password
      if (user) {
        await api.put(`/users/${user.id}`, payload)
        toast.success('Utilisateur mis à jour')
      } else {
        await api.post('/users/', payload)
        toast.success('Utilisateur créé')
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
        <h3 className="font-semibold text-lg mb-4">{user ? 'Modifier' : 'Nouvel utilisateur'}</h3>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Nom *</label>
            <input className="input" name="name" value={form.name} onChange={handle} required />
          </div>
          <div>
            <label className="label">Email *</label>
            <input className="input" type="email" name="email" value={form.email} onChange={handle} required />
          </div>
          <div>
            <label className="label">{user ? 'Nouveau mot de passe (laisser vide pour ne pas changer)' : 'Mot de passe *'}</label>
            <input className="input" type="password" name="password" value={form.password} onChange={handle} required={!user} />
          </div>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" name="is_admin" checked={form.is_admin} onChange={handle} className="rounded" />
              Administrateur
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" name="is_active" checked={form.is_active} onChange={handle} className="rounded" />
              Actif
            </label>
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

export default function Users() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const { user: me } = useAuthStore()

  const load = () => api.get('/users/').then(r => setUsers(r.data)).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const del = async (id) => {
    if (!confirm('Supprimer cet utilisateur ?')) return
    try {
      await api.delete(`/users/${id}`)
      toast.success('Utilisateur supprimé')
      load()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur')
    }
  }

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement...</div>

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Utilisateurs</h1>
        <button onClick={() => setModal('new')} className="btn-primary"><PlusIcon className="h-4 w-4" /> Nouvel utilisateur</button>
      </div>
      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              <th className="text-left px-6 py-3 text-gray-500 font-medium">Nom</th>
              <th className="text-left px-4 py-3 text-gray-500 font-medium">Email</th>
              <th className="text-center px-4 py-3 text-gray-500 font-medium">Rôle</th>
              <th className="text-center px-4 py-3 text-gray-500 font-medium">Statut</th>
              <th className="text-left px-4 py-3 text-gray-500 font-medium">Créé le</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} className="border-b border-gray-50 hover:bg-gray-50">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-semibold text-sm flex-shrink-0">
                      {u.name[0].toUpperCase()}
                    </div>
                    <span className="font-medium text-gray-900">{u.name}</span>
                    {u.id === me?.id && <span className="text-xs text-primary-600">(moi)</span>}
                  </div>
                </td>
                <td className="px-4 py-4 text-gray-500">{u.email}</td>
                <td className="px-4 py-4 text-center">
                  {u.is_admin
                    ? <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full"><ShieldCheckIcon className="h-3 w-3" />Admin</span>
                    : <span className="text-xs text-gray-400">Membre</span>}
                </td>
                <td className="px-4 py-4 text-center">
                  {u.is_active ? <span className="badge-ok">Actif</span> : <span className="badge-low">Inactif</span>}
                </td>
                <td className="px-4 py-4 text-gray-500">{new Date(u.created_at).toLocaleDateString('fr-FR')}</td>
                <td className="px-4 py-4">
                  <div className="flex gap-1 justify-end">
                    <button onClick={() => setModal(u)} className="p-1.5 rounded hover:bg-gray-100 text-gray-400"><PencilIcon className="h-4 w-4" /></button>
                    {u.id !== me?.id && (
                      <button onClick={() => del(u.id)} className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-500"><TrashIcon className="h-4 w-4" /></button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {modal && <UserModal user={modal === 'new' ? null : modal} onClose={() => setModal(null)} onDone={() => { setModal(null); load() }} />}
    </div>
  )
}
