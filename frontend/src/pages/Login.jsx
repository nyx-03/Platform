import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../api/client'
import { useAuthStore } from '../store/authStore'

export default function Login() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [mode, setMode] = useState('login')
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: '' })

  const handle = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      if (mode === 'login') {
        const { data } = await api.post('/auth/login/', { email: form.email, password: form.password })
        setAuth(data.access_token, data.user)
        navigate('/')
      } else {
        const { data } = await api.post('/auth/register/', form)
        setAuth(data.access_token, data.user)
        navigate('/')
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur de connexion')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-indigo-100 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <span className="text-5xl">📦</span>
          <h1 className="mt-3 text-3xl font-bold text-gray-900">InventoryTrack</h1>
          <p className="text-gray-500 mt-1">Gestion d'inventaire maison</p>
        </div>

        <div className="card">
          <div className="flex rounded-lg bg-gray-100 p-1 mb-6">
            {['login', 'register'].map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                  mode === m ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {m === 'login' ? 'Connexion' : 'Créer un compte'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="label">Nom</label>
                <input className="input" name="name" value={form.name} onChange={handle} required placeholder="Votre nom" />
              </div>
            )}
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" name="email" value={form.email} onChange={handle} required placeholder="email@exemple.com" />
            </div>
            <div>
              <label className="label">Mot de passe</label>
              <input className="input" type="password" name="password" value={form.password} onChange={handle} required placeholder="••••••••" />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-2.5">
              {loading ? 'Chargement...' : mode === 'login' ? 'Se connecter' : "S'inscrire"}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
