import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeftIcon, TagIcon } from '@heroicons/react/24/outline'
import api from '../api/client'
import { PageState } from '../components/PageState'

export default function CategoryBrowse() {
  const [categories, setCategories] = useState([])
  const [stocks, setStocks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    Promise.all([api.get('/categories/'), api.get('/stock/')])
      .then(([catRes, stockRes]) => {
        setCategories(catRes.data)
        setStocks(stockRes.data)
      })
      .catch(e => setError(e.response?.data?.detail || 'Erreur de chargement'))
      .finally(() => setLoading(false))
  }, [])

  if (loading || error) return <PageState loading={loading} error={error} />

  // Compter les produits par catégorie
  const countByCategory = {}
  const quantityByCategory = {}
  stocks.forEach(s => {
    const catId = s.product?.category?.id
    if (catId) {
      countByCategory[catId] = (countByCategory[catId] || 0) + 1
      quantityByCategory[catId] = (quantityByCategory[catId] || 0) + Number(s.quantity)
    }
  })

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <Link to="/inventory" className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
          <ArrowLeftIcon className="h-5 w-5" />
        </Link>
        <TagIcon className="h-6 w-6 text-purple-500" />
        <h1 className="text-2xl font-bold text-gray-900">Catégories</h1>
        <span className="text-sm text-gray-400">{categories.length} catégorie{categories.length !== 1 ? 's' : ''}</span>
      </div>

      {categories.length === 0 ? (
        <div className="card text-center py-16 text-gray-400">Aucune catégorie disponible</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {categories.map(cat => {
            const count = countByCategory[cat.id] || 0
            const lowStock = stocks.filter(s =>
              String(s.product?.category?.id) === String(cat.id) && s.quantity < s.min_quantity
            ).length

            return (
              <Link
                key={cat.id}
                to={`/inventory/browse/${cat.id}`}
                className="card p-5 flex flex-col items-center gap-3 hover:shadow-md transition-all group text-center border border-transparent hover:border-gray-200"
              >
                {/* Icône */}
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shadow-sm"
                  style={{ backgroundColor: (cat.color || '#6366f1') + '20' }}
                >
                  {cat.icon || '📦'}
                </div>

                {/* Nom */}
                <p className="font-semibold text-gray-900 group-hover:text-primary-600 transition-colors leading-tight">
                  {cat.name}
                </p>

                {/* Stats */}
                <div className="flex flex-col items-center gap-0.5 w-full">
                  <p className="text-sm text-gray-500">
                    {count} produit{count !== 1 ? 's' : ''}
                  </p>
                  {lowStock > 0 && (
                    <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium">
                      {lowStock} stock{lowStock > 1 ? 's' : ''} bas
                    </span>
                  )}
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
