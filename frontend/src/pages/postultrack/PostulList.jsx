import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PlusIcon, MagnifyingGlassIcon, ArrowPathIcon } from '@heroicons/react/24/outline'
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

const URL_STATUT_DOT = {
  en_ligne: 'bg-green-400',
  hors_ligne: 'bg-red-400',
  expiree: 'bg-orange-400',
  erreur: 'bg-yellow-400',
  non_verifiee: 'bg-gray-300',
}

export default function PostulList() {
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchParams, setSearchParams] = useSearchParams()

  const statut = searchParams.get('statut') || ''
  const q = searchParams.get('q') || ''

  const load = () => {
    setLoading(true)
    const params = {}
    if (statut) params.statut = statut
    if (q) params.q = q
    api.get('/postulations/', { params }).then(r => {
      setPosts(r.data.results || r.data)
    }).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [statut, q])

  const setFilter = (key, val) => {
    const next = new URLSearchParams(searchParams)
    if (val) next.set(key, val); else next.delete(key)
    setSearchParams(next)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Candidatures</h1>
        <Link to="/postultrack/nouvelle" className="btn-primary text-sm flex items-center gap-2">
          <PlusIcon className="h-4 w-4" /> Nouvelle
        </Link>
      </div>

      {/* Filtres */}
      <div className="card mb-4 flex flex-wrap gap-3">
        <div className="flex-1 min-w-48 relative">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text" placeholder="Rechercher…" defaultValue={q}
            className="form-input pl-9 w-full text-sm"
            onKeyDown={e => e.key === 'Enter' && setFilter('q', e.target.value)}
            onBlur={e => setFilter('q', e.target.value)}
          />
        </div>
        <select value={statut} onChange={e => setFilter('statut', e.target.value)} className="form-input text-sm">
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button onClick={load} className="btn-secondary text-sm">
          <ArrowPathIcon className="h-4 w-4" />
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Chargement…</div>
      ) : posts.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <p className="mb-4">Aucune candidature trouvée</p>
          <Link to="/postultrack/nouvelle" className="btn-primary text-sm">Ajouter une candidature</Link>
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">Entreprise / Poste</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium hidden md:table-cell">Date</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">Statut</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium hidden lg:table-cell">URL</th>
                </tr>
              </thead>
              <tbody>
                {posts.map(p => (
                  <tr key={p.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <Link to={`/postultrack/candidatures/${p.id}`} className="hover:text-primary-600">
                        <p className="font-medium text-gray-900">{p.entreprise}</p>
                        <p className="text-xs text-gray-500">{p.poste}</p>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-500 hidden md:table-cell whitespace-nowrap">
                      {new Date(p.date_postulation).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${STATUT_COLORS[p.statut]}`}>
                        {STATUT_LABELS[p.statut]}
                      </span>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      {p.has_url ? (
                        <span className="flex items-center gap-1.5">
                          <span className={`h-2 w-2 rounded-full ${URL_STATUT_DOT[p.url_statut] || 'bg-gray-300'}`} />
                          <span className="text-xs text-gray-400">{p.url_statut}</span>
                        </span>
                      ) : <span className="text-xs text-gray-300">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
