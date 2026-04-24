import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  PencilIcon, TrashIcon, ArrowPathIcon, ArrowLeftIcon,
  CheckCircleIcon, BellIcon,
} from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../../api/client'

const STATUT_LABELS = {
  envoyee: 'Envoyée', en_attente: 'En attente', relancee: 'Relancée',
  entretien: 'Entretien', acceptee: 'Acceptée', refusee: 'Refusée',
  expiree: 'Expirée', abandonnee: 'Abandonnée',
}
const STATUT_COLORS = {
  envoyee: 'bg-blue-100 text-blue-700', en_attente: 'bg-yellow-100 text-yellow-700',
  relancee: 'bg-purple-100 text-purple-700', entretien: 'bg-orange-100 text-orange-700',
  acceptee: 'bg-green-100 text-green-700', refusee: 'bg-red-100 text-red-700',
  expiree: 'bg-gray-100 text-gray-500', abandonnee: 'bg-gray-100 text-gray-500',
}
const URL_DOT = {
  en_ligne: 'bg-green-400', hors_ligne: 'bg-red-400',
  expiree: 'bg-orange-400', erreur: 'bg-yellow-400', non_verifiee: 'bg-gray-300',
}

export default function PostulDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [post, setPost] = useState(null)
  const [loading, setLoading] = useState(true)
  const [checking, setChecking] = useState(false)

  const load = () => {
    api.get(`/postulations/${id}/`).then(r => setPost(r.data)).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [id])

  const checkUrl = async () => {
    setChecking(true)
    try {
      const r = await api.post(`/postulations/${id}/check-url/`)
      setPost(prev => ({ ...prev, url_statut: r.data.url_statut, url_code_http: r.data.url_code_http }))
      toast.success('URL vérifiée')
    } catch {
      toast.error('Erreur lors de la vérification')
    } finally {
      setChecking(false)
    }
  }

  const markNotifRead = async (nId) => {
    await api.post(`/notifications/${nId}/read/`)
    setPost(prev => ({
      ...prev,
      notifications: prev.notifications.map(n => n.id === nId ? { ...n, lue: true } : n)
    }))
  }

  const handleDelete = async () => {
    if (!confirm(`Supprimer la candidature chez ${post.entreprise} ?`)) return
    await api.delete(`/postulations/${id}/`)
    toast.success('Candidature supprimée')
    navigate('/postultrack/candidatures')
  }

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement…</div>
  if (!post) return <div className="text-center py-20 text-gray-400">Candidature introuvable</div>

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <Link to="/postultrack/candidatures" className="p-2 rounded-lg hover:bg-gray-100 text-gray-400">
          <ArrowLeftIcon className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{post.entreprise}</h1>
          <p className="text-gray-500">{post.poste}</p>
        </div>
        <div className="flex gap-2">
          <Link to={`/postultrack/candidatures/${id}/modifier`} className="btn-secondary text-sm flex items-center gap-1">
            <PencilIcon className="h-4 w-4" /> Modifier
          </Link>
          <button onClick={handleDelete} className="btn-danger text-sm flex items-center gap-1">
            <TrashIcon className="h-4 w-4" /> Supprimer
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {/* Infos principales */}
        <div className="md:col-span-2 space-y-4">
          <div className="card">
            <div className="flex items-center gap-3 mb-4">
              <span className={`text-sm px-3 py-1 rounded-full font-medium ${STATUT_COLORS[post.statut]}`}>
                {STATUT_LABELS[post.statut]}
              </span>
              {post.has_url && (
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${URL_DOT[post.url_statut]}`} />
                  <span className="text-sm text-gray-500">{post.url_statut}</span>
                  <button onClick={checkUrl} disabled={checking} className="text-xs text-primary-600 hover:underline flex items-center gap-1">
                    <ArrowPathIcon className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} />
                    Vérifier
                  </button>
                </div>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              {[
                ['Date candidature', new Date(post.date_postulation).toLocaleDateString('fr-FR')],
                ['Localisation', post.localisation || '—'],
                ['Salaire', post.salaire || '—'],
                ['Date relance', post.date_relance ? new Date(post.date_relance).toLocaleDateString('fr-FR') : '—'],
              ].map(([label, val]) => (
                <div key={label}>
                  <dt className="text-gray-400 text-xs">{label}</dt>
                  <dd className="font-medium text-gray-900 mt-0.5">{val}</dd>
                </div>
              ))}
            </dl>

            {post.url_offre && (
              <div className="mt-4 pt-4 border-t border-gray-100">
                <p className="text-xs text-gray-400 mb-1">Offre</p>
                <a href={post.url_offre} target="_blank" rel="noopener noreferrer"
                  className="text-sm text-primary-600 hover:underline break-all">{post.url_offre}</a>
              </div>
            )}

            {post.notes && (
              <div className="mt-4 pt-4 border-t border-gray-100">
                <p className="text-xs text-gray-400 mb-1">Notes</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{post.notes}</p>
              </div>
            )}
          </div>
        </div>

        {/* Notifications */}
        <div className="card h-fit">
          <h2 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <BellIcon className="h-4 w-4" /> Notifications
          </h2>
          {!post.notifications?.length
            ? <p className="text-sm text-gray-400">Aucune notification</p>
            : post.notifications.map(n => (
              <div key={n.id} className={`mb-2 p-2 rounded-lg text-sm ${n.lue ? 'opacity-50' : 'bg-blue-50'}`}>
                <p className="text-gray-700">{n.message}</p>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs text-gray-400">
                    {new Date(n.created_at).toLocaleDateString('fr-FR')}
                  </span>
                  {!n.lue && (
                    <button onClick={() => markNotifRead(n.id)} className="text-xs text-primary-600 hover:underline flex items-center gap-1">
                      <CheckCircleIcon className="h-3 w-3" /> Lu
                    </button>
                  )}
                </div>
              </div>
            ))
          }
        </div>
      </div>
    </div>
  )
}
