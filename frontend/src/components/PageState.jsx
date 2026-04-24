import { useState } from 'react'
import { ExclamationTriangleIcon, ArrowPathIcon } from '@heroicons/react/24/outline'

/**
 * États de page réutilisables : chargement, erreur, vide.
 *
 * Usage :
 *   <PageState loading />
 *   <PageState error="Message d'erreur" onRetry={load} />
 *   <PageState empty message="Aucune donnée" />
 */
export function PageState({ loading, error, empty, message, onRetry, children }) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-gray-400 gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-gray-200 border-t-primary-500 animate-spin" />
        <p className="text-sm">{message || 'Chargement…'}</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center gap-4">
        <div className="h-12 w-12 rounded-full bg-red-50 flex items-center justify-center">
          <ExclamationTriangleIcon className="h-6 w-6 text-red-500" />
        </div>
        <div>
          <p className="font-medium text-gray-900">Une erreur est survenue</p>
          <p className="text-sm text-gray-500 mt-1">{error}</p>
        </div>
        {onRetry && (
          <button onClick={onRetry} className="btn-secondary text-sm flex items-center gap-2">
            <ArrowPathIcon className="h-4 w-4" /> Réessayer
          </button>
        )}
      </div>
    )
  }

  if (empty) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center gap-3 text-gray-400">
        {children || (
          <>
            <div className="text-4xl opacity-30">📭</div>
            <p className="text-sm">{message || 'Aucun élément'}</p>
          </>
        )}
      </div>
    )
  }

  return null
}

/**
 * Hook utilitaire pour gérer l'état loading/error d'une page.
 *
 * Usage :
 *   const { loading, error, run } = usePageLoad()
 *   useEffect(() => { run(() => api.get('/…').then(r => setData(r.data))) }, [])
 */
export function usePageLoad() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const run = async (fn) => {
    setLoading(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Erreur inconnue'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return { loading, error, run }
}
