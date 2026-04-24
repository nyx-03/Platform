import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeftIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import api from '../api/client'
import { PageState } from '../components/PageState'

export default function CategoryStock() {
  const { id } = useParams()
  const [category, setCategory] = useState(null)
  const [stocks, setStocks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    Promise.all([api.get('/categories/'), api.get('/stock/')])
      .then(([catRes, stockRes]) => {
        const cat = catRes.data.find(c => String(c.id) === String(id))
        setCategory(cat || null)
        const filtered = stockRes.data
          .filter(s => String(s.product?.category?.id) === String(id))
          .sort((a, b) => a.product.name.localeCompare(b.product.name, 'fr'))
        setStocks(filtered)
      })
      .catch(e => setError(e.response?.data?.detail || 'Erreur de chargement'))
      .finally(() => setLoading(false))
  }, [id])

  if (loading || error) return <PageState loading={loading} error={error} />
  if (!category) return <PageState error="Catégorie introuvable" />

  const lowCount = stocks.filter(s => s.quantity < s.min_quantity).length

  return (
    <div>
      {/* En-tête */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <Link to="/inventory/browse" className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
          <ArrowLeftIcon className="h-5 w-5" />
        </Link>

        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
          style={{ backgroundColor: (category.color || '#6366f1') + '20' }}
        >
          {category.icon || '📦'}
        </div>

        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold text-gray-900">{category.name}</h1>
          <p className="text-sm text-gray-400">
            {stocks.length} produit{stocks.length !== 1 ? 's' : ''}
            {lowCount > 0 && (
              <span className="ml-2 text-red-500 font-medium">
                · {lowCount} stock{lowCount > 1 ? 's' : ''} insuffisant{lowCount > 1 ? 's' : ''}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Contenu */}
      {stocks.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-4xl mb-3">{category.icon || '📦'}</p>
          <p className="text-lg font-medium text-gray-700">Aucun produit en stock</p>
          <p className="text-gray-400 text-sm mt-1">
            Cette catégorie ne contient pas encore de produits.
          </p>
          <Link to="/inventory/products" className="btn-primary mt-4 inline-flex">
            Gérer les produits
          </Link>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-100">
              <tr style={{ backgroundColor: (category.color || '#6366f1') + '10' }}>
                <th className="text-left px-5 py-3 font-semibold text-gray-600">Produit</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 hidden sm:table-cell">Emplacement</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-600">Min.</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600">En stock</th>
                <th className="text-right px-5 py-3 font-semibold text-gray-600">Statut</th>
              </tr>
            </thead>
            <tbody>
              {stocks.map(s => {
                const isLow = s.quantity < s.min_quantity
                const pct = s.min_quantity > 0
                  ? Math.min(100, Math.round((s.quantity / s.min_quantity) * 100))
                  : 100

                return (
                  <tr key={s.id} className={`border-b border-gray-50 hover:bg-gray-50 transition-colors ${isLow ? 'bg-red-50/30' : ''}`}>
                    {/* Produit */}
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        {isLow && <ExclamationTriangleIcon className="h-4 w-4 text-red-400 flex-shrink-0" />}
                        <span className="font-medium text-gray-900">{s.product.name}</span>
                      </div>
                    </td>

                    {/* Emplacement */}
                    <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">
                      {s.location || <span className="text-gray-300">—</span>}
                    </td>

                    {/* Minimum */}
                    <td className="px-4 py-3 text-right text-gray-400 whitespace-nowrap">
                      {s.min_quantity} {s.product.unit}
                    </td>

                    {/* Stock + barre */}
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-center gap-1">
                        <span className={`font-semibold whitespace-nowrap ${isLow ? 'text-red-600' : 'text-green-600'}`}>
                          {s.quantity} {s.product.unit}
                        </span>
                        <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${isLow ? 'bg-red-400' : 'bg-green-400'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Statut */}
                    <td className="px-5 py-3 text-right">
                      {isLow ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
                          À réapprovisionner
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
                          OK
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
