import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BriefcaseIcon, CheckCircleIcon, ClockIcon, ExclamationTriangleIcon,
  BellIcon, ArrowPathIcon,
} from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../../api/client'

const STATUT_LABELS = {
  envoyee: 'Envoyée', en_attente: 'En attente', relancee: 'Relancée',
  entretien: 'Entretien', acceptee: 'Acceptée', refusee: 'Refusée',
  expiree: 'Expirée', abandonnee: 'Abandonnée',
}

const STATUT_COLORS = {
  envoyee: 'bg-blue-100 text-blue-700',
  en_attente: 'bg-yellow-100 text-yellow-700',
  relancee: 'bg-purple-100 text-purple-700',
  entretien: 'bg-orange-100 text-orange-700',
  acceptee: 'bg-green-100 text-green-700',
  refusee: 'bg-red-100 text-red-700',
  expiree: 'bg-gray-100 text-gray-500',
  abandonnee: 'bg-gray-100 text-gray-500',
}

export default function PostulDashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    api.get('/postulations/stats/').then(r => setData(r.data)).finally(() => setLoading(false))
  }, [])

  const checkAllUrls = async () => {
    setChecking(true)
    try {
      await api.post('/postulations/check-all-urls/')
      toast.success('Vérification lancée en arrière-plan')
    } catch {
      toast.error('Erreur lors du lancement')
    } finally {
      setChecking(false)
    }
  }

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement…</div>

  const { total, by_statut = {}, url_ok, url_hors_ligne, relances_overdue, relances_soon, trend = [], recentes = [], notifications = [] } = data

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">PostulTrack</h1>
        <button onClick={checkAllUrls} disabled={checking}
          className="btn-secondary text-sm flex items-center gap-2">
          <ArrowPathIcon className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
          Vérifier les URLs
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Total', value: total, icon: BriefcaseIcon, color: 'bg-blue-50 text-blue-600' },
          { label: 'En attente', value: (by_statut.envoyee || 0) + (by_statut.en_attente || 0), icon: ClockIcon, color: 'bg-yellow-50 text-yellow-600' },
          { label: 'Entretiens', value: by_statut.entretien || 0, icon: CheckCircleIcon, color: 'bg-green-50 text-green-600' },
          { label: 'Relances en retard', value: relances_overdue, icon: ExclamationTriangleIcon, color: 'bg-red-50 text-red-600' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card flex items-center gap-3 p-4">
            <div className={`p-2.5 rounded-xl ${color} flex-shrink-0`}><Icon className="h-5 w-5" /></div>
            <div>
              <p className="text-xl font-bold text-gray-900">{value}</p>
              <p className="text-xs text-gray-500">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-4">
        {/* Tendance 6 mois */}
        <div className="card">
          <h2 className="font-semibold text-gray-900 mb-3">Tendance 6 mois</h2>
          <div className="flex items-end gap-2 h-24">
            {trend.map(({ month, count }) => {
              const max = Math.max(...trend.map(t => t.count), 1)
              const h = Math.round((count / max) * 100)
              return (
                <div key={month} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs text-gray-500">{count}</span>
                  <div className="w-full bg-primary-100 rounded-t" style={{ height: `${h}%`, minHeight: count > 0 ? '4px' : '0' }} />
                  <span className="text-xs text-gray-400">{month}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Répartition statuts */}
        <div className="card">
          <h2 className="font-semibold text-gray-900 mb-3">Répartition</h2>
          <div className="space-y-2">
            {Object.entries(by_statut).filter(([, v]) => v > 0).map(([k, v]) => (
              <div key={k} className="flex items-center gap-2">
                <span className={`text-xs px-2 py-0.5 rounded-full ${STATUT_COLORS[k]}`}>{STATUT_LABELS[k]}</span>
                <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-primary-400 rounded-full" style={{ width: `${(v / total) * 100}%` }} />
                </div>
                <span className="text-xs text-gray-500 w-4 text-right">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Candidatures récentes */}
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-gray-900">Récentes</h2>
            <Link to="/postultrack/candidatures" className="text-sm text-primary-600 hover:underline">Voir tout →</Link>
          </div>
          {recentes.length === 0
            ? <p className="text-sm text-gray-400 text-center py-4">Aucune candidature</p>
            : recentes.map(p => (
              <Link key={p.id} to={`/postultrack/candidatures/${p.id}`}
                className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0 hover:bg-gray-50 -mx-4 px-4 rounded">
                <div>
                  <p className="text-sm font-medium text-gray-900">{p.entreprise}</p>
                  <p className="text-xs text-gray-500">{p.poste}</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full ${STATUT_COLORS[p.statut]}`}>{STATUT_LABELS[p.statut]}</span>
              </Link>
            ))
          }
        </div>

        {/* Notifications */}
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-gray-900 flex items-center gap-2">
              <BellIcon className="h-4 w-4" /> Notifications
            </h2>
            <Link to="/postultrack/notifications" className="text-sm text-primary-600 hover:underline">Voir tout →</Link>
          </div>
          {notifications.length === 0
            ? <p className="text-sm text-gray-400 text-center py-4">Aucune notification</p>
            : notifications.map(n => (
              <div key={n.id} className="flex gap-2 py-2 border-b border-gray-50 last:border-0">
                <div className="flex-1">
                  <p className="text-xs text-gray-700">{n.message}</p>
                  <p className="text-xs text-gray-400">{n.postulation_entreprise}</p>
                </div>
              </div>
            ))
          }
        </div>
      </div>
    </div>
  )
}
