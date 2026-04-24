import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { ExclamationTriangleIcon, CubeIcon, TagIcon, PlusIcon, MinusIcon, ClockIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../api/client'
import { PageState } from '../components/PageState'

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [updating, setUpdating] = useState({})

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    api.get('/dashboard/stats/')
      .then(r => setData(r.data))
      .catch(err => setError(err.response?.data?.detail || 'Impossible de charger le tableau de bord'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const adjust = async (stock, delta) => {
    if (updating[stock.product_id]) return
    if (delta < 0 && stock.quantity <= 0) {
      toast.error('Stock déjà à zéro')
      return
    }
    setUpdating(u => ({ ...u, [stock.product_id]: true }))
    try {
      await api.post('/stock/movement/', {
        product_id: stock.product_id,
        type: delta > 0 ? 'in' : 'out',
        quantity: Math.abs(delta),
        note: 'Ajustement rapide depuis le tableau de bord',
      })
      setData(prev => {
        const updatedAlerts = prev.alerts
          .map(s => s.product_id === stock.product_id
            ? { ...s, quantity: s.quantity + delta, needed_quantity: Math.max(0, s.min_quantity - (s.quantity + delta)) }
            : s
          )
          .filter(s => s.quantity < s.min_quantity)
        return { ...prev, alerts: updatedAlerts }
      })
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Mouvement impossible')
      load()
    } finally {
      setUpdating(u => ({ ...u, [stock.product_id]: false }))
    }
  }

  if (loading || error) return <PageState loading={loading} error={error} onRetry={load} />

  const statCards = [
    { label: 'Produits', value: data.total_products, icon: TagIcon, color: 'bg-blue-50 text-blue-600' },
    { label: 'Articles en stock', value: data.total_stock, icon: CubeIcon, color: 'bg-green-50 text-green-600' },
    { label: 'Catégories', value: data.total_categories, icon: TagIcon, color: 'bg-purple-50 text-purple-600', to: '/inventory/browse' },
    { label: 'Articles manquants', value: data.alerts.length, icon: ExclamationTriangleIcon, color: 'bg-red-50 text-red-600' },
  ]

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Tableau de bord</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {statCards.map(({ label, value, icon: Icon, color, to }) => {
          const inner = (
            <>
              <div className={`p-2.5 rounded-xl ${color} flex-shrink-0`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xl font-bold text-gray-900">{value}</p>
                <p className="text-xs text-gray-500 leading-tight">{label}</p>
              </div>
            </>
          )
          return to ? (
            <Link key={label} to={to}
              className="card flex items-center gap-3 p-4 hover:shadow-md hover:border-purple-200 transition-all border border-transparent">
              {inner}
            </Link>
          ) : (
            <div key={label} className="card flex items-center gap-3 p-4">{inner}</div>
          )
        })}
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2">
            <ExclamationTriangleIcon className="h-5 w-5 text-red-500" />
            Articles à réapprovisionner
          </h2>
          <Link to="/shopping-list" className="text-sm text-primary-600 hover:underline">
            Voir la liste de courses →
          </Link>
        </div>

        {data.alerts.length === 0 ? (
          <p className="text-center py-8 text-gray-400">Tout le stock est suffisant ✓</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[600px]">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-2 text-gray-500 font-medium">Produit</th>
                  <th className="text-left py-2 text-gray-500 font-medium">Catégorie</th>
                  <th className="text-left py-2 text-gray-500 font-medium">Emplacement</th>
                  <th className="text-right py-2 text-gray-500 font-medium">Minimum</th>
                  <th className="text-center py-2 text-gray-500 font-medium">Stock actuel</th>
                  <th className="text-right py-2 text-gray-500 font-medium">À acheter</th>
                </tr>
              </thead>
              <tbody>
                {data.alerts.map((s) => (
                  <tr key={s.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-3 font-medium whitespace-nowrap">{s.product.name}</td>
                    <td className="py-3 text-gray-500 whitespace-nowrap">{s.product.category?.name || '—'}</td>
                    <td className="py-3 text-gray-500 whitespace-nowrap">{s.location || '—'}</td>
                    <td className="py-3 text-right text-gray-400 whitespace-nowrap">{s.min_quantity} {s.product.unit}</td>
                    <td className="py-3">
                      <div className="flex items-center justify-center gap-2">
                        <button onClick={() => adjust(s, -1)} disabled={updating[s.product_id] || s.quantity <= 0}
                          className="h-7 w-7 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-gray-400 transition-colors disabled:opacity-30">
                          <MinusIcon className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-16 text-center font-semibold text-red-600">
                          {s.quantity} <span className="text-xs font-normal text-gray-400">{s.product.unit}</span>
                        </span>
                        <button onClick={() => adjust(s, 1)} disabled={updating[s.product_id]}
                          className="h-7 w-7 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-green-50 hover:border-green-200 hover:text-green-600 text-gray-400 transition-colors disabled:opacity-30">
                          <PlusIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <span className="badge-low">{s.needed_quantity} {s.product.unit}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section péremptions */}
      {data.expiring?.length > 0 && (
        <div className="card mt-6">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
            <ClockIcon className="h-5 w-5 text-orange-500" />
            Produits bientôt périmés
            <span className="ml-1 text-xs font-normal bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full">
              dans les 30 jours
            </span>
          </h2>
          <div className="space-y-2">
            {data.expiring.map((s) => {
              const isExpired = s.days_left < 0
              const isToday = s.days_left === 0
              const isCritical = s.days_left <= 3
              const isWarning = s.days_left <= 7
              return (
                <div key={s.id} className={`flex items-center justify-between p-3 rounded-lg border
                  ${isExpired || isToday ? 'bg-red-50 border-red-200' : isCritical ? 'bg-orange-50 border-orange-200' : isWarning ? 'bg-yellow-50 border-yellow-200' : 'bg-gray-50 border-gray-200'}`}>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 text-sm truncate">{s.product.name}</p>
                    <p className="text-xs text-gray-500">{s.product.category?.name || '—'}{s.location ? ` · ${s.location}` : ''}</p>
                  </div>
                  <div className="text-right flex-shrink-0 ml-3">
                    <p className={`text-sm font-semibold ${isExpired || isToday ? 'text-red-600' : isCritical ? 'text-orange-600' : isWarning ? 'text-yellow-700' : 'text-gray-500'}`}>
                      {isExpired ? 'Périmé !' : isToday ? "Aujourd'hui" : `J-${s.days_left}`}
                    </p>
                    <p className="text-xs text-gray-400">
                      {new Date(s.expiry_date).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
