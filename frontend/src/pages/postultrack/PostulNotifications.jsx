import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircleIcon, BellSlashIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../../api/client'

export default function PostulNotifications() {
  const [notifs, setNotifs] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')

  const load = () => {
    const params = filter === 'unread' ? { lue: 'false' } : filter === 'read' ? { lue: 'true' } : {}
    api.get('/notifications/', { params }).then(r => setNotifs(r.data.results || r.data)).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [filter])

  const markRead = async (id) => {
    await api.post(`/notifications/${id}/read/`)
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, lue: true } : n))
  }

  const markAllRead = async () => {
    await api.post('/notifications/read-all/')
    setNotifs(prev => prev.map(n => ({ ...n, lue: true })))
    toast.success('Toutes les notifications marquées comme lues')
  }

  const unreadCount = notifs.filter(n => !n.lue).length

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Notifications
          {unreadCount > 0 && (
            <span className="ml-2 text-sm bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-normal">{unreadCount}</span>
          )}
        </h1>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="btn-secondary text-sm flex items-center gap-2">
            <CheckCircleIcon className="h-4 w-4" /> Tout marquer lu
          </button>
        )}
      </div>

      <div className="flex gap-2 mb-4">
        {[['all', 'Toutes'], ['unread', 'Non lues'], ['read', 'Lues']].map(([k, v]) => (
          <button key={k} onClick={() => setFilter(k)}
            className={`text-sm px-3 py-1.5 rounded-lg font-medium transition-colors ${filter === k ? 'bg-primary-100 text-primary-700' : 'text-gray-500 hover:bg-gray-100'}`}>
            {v}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Chargement…</div>
      ) : notifs.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <BellSlashIcon className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p>Aucune notification</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifs.map(n => (
            <div key={n.id} className={`card flex items-start gap-3 p-4 ${!n.lue ? 'border-l-4 border-l-primary-400' : ''}`}>
              <div className="flex-1">
                <p className="text-sm text-gray-800">{n.message}</p>
                <div className="flex items-center gap-3 mt-1">
                  <Link to={`/postultrack/candidatures/${n.postulation}`}
                    className="text-xs text-primary-600 hover:underline">
                    {n.postulation_entreprise} — {n.postulation_poste}
                  </Link>
                  <span className="text-xs text-gray-400">
                    {new Date(n.created_at).toLocaleDateString('fr-FR')}
                  </span>
                </div>
              </div>
              {!n.lue && (
                <button onClick={() => markRead(n.id)}
                  className="text-xs text-gray-400 hover:text-primary-600 flex items-center gap-1 flex-shrink-0">
                  <CheckCircleIcon className="h-4 w-4" /> Lu
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
