import axios from 'axios'
import toast from 'react-hot-toast'
import { useAuthStore } from '../store/authStore'

const api = axios.create({ baseURL: '/api' })

// ── Request : injecte le token ─────────────────────────────────────────────────
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// ── Response : gestion des erreurs ────────────────────────────────────────────
let isRefreshing = false
let failedQueue = []

const processQueue = (error, token = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error)
    else resolve(token)
  })
  failedQueue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config

    // 401 : tentative de refresh avant de déconnecter
    if (error.response?.status === 401 && !original._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then(token => {
          original.headers.Authorization = `Bearer ${token}`
          return api(original)
        })
      }

      original._retry = true
      isRefreshing = true

      try {
        // On ne stocke pas de refresh token côté client pour cet app
        // → déconnexion propre avec message clair
        throw new Error('no_refresh')
      } catch {
        processQueue(error, null)
        useAuthStore.getState().logout()
        toast.error('Session expirée — veuillez vous reconnecter', { duration: 4000 })
        setTimeout(() => { window.location.href = '/login' }, 1500)
        return Promise.reject(error)
      } finally {
        isRefreshing = false
      }
    }

    // 403 : accès refusé
    if (error.response?.status === 403) {
      toast.error('Accès non autorisé')
    }

    // 429 : rate limit
    if (error.response?.status === 429) {
      toast.error('Trop de requêtes — veuillez patienter')
    }

    // 500 : erreur serveur
    if (error.response?.status >= 500) {
      toast.error('Erreur serveur — réessayez dans un instant')
    }

    return Promise.reject(error)
  }
)

export default api
