import { useEffect, useState } from 'react'
import { DocumentTextIcon, TableCellsIcon, PlusIcon, TrashIcon, XMarkIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../api/client'

function AddProductModal({ onClose, onDone }) {
  const [products, setProducts] = useState([])
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    api.get('/products/').then(r => setProducts(r.data))
  }, [])

  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.category?.name || '').toLowerCase().includes(search.toLowerCase())
  )

  const submit = async () => {
    if (!selected) return
    setLoading(true)
    try {
      await api.post('/shopping-list/add/', { product_id: selected.id, quantity: parseFloat(quantity) })
      toast.success(`${selected.name} ajouté à la liste`)
      onDone()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-lg">Ajouter un produit</h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100 text-gray-400">
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <input
          className="input mb-3"
          placeholder="Rechercher un produit..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          autoFocus
        />

        <div className="max-h-52 overflow-y-auto border border-gray-100 rounded-lg mb-4">
          {filtered.length === 0 ? (
            <p className="text-center py-6 text-sm text-gray-400">Aucun produit trouvé</p>
          ) : (
            filtered.map(p => (
              <button
                key={p.id}
                onClick={() => setSelected(p)}
                className={`w-full text-left px-4 py-2.5 text-sm flex items-center gap-3 hover:bg-gray-50 transition-colors ${
                  selected?.id === p.id ? 'bg-primary-50 text-primary-700' : ''
                }`}
              >
                <span className="flex-1 font-medium">{p.name}</span>
                <span className="text-xs text-gray-400">{p.category?.name || '—'}</span>
                <span className="text-xs text-gray-400">{p.unit}</span>
              </button>
            ))
          )}
        </div>

        {selected && (
          <div className="mb-4 p-3 bg-primary-50 rounded-lg flex items-center gap-3">
            <span className="flex-1 text-sm font-medium text-primary-700">{selected.name}</span>
            <label className="text-sm text-gray-600">Quantité :</label>
            <input
              className="input w-24 py-1"
              type="number"
              min="0.1"
              step="0.1"
              value={quantity}
              onChange={e => setQuantity(e.target.value)}
            />
            <span className="text-sm text-gray-500">{selected.unit}</span>
          </div>
        )}

        <div className="flex gap-2">
          <button onClick={onClose} className="btn-secondary flex-1">Annuler</button>
          <button onClick={submit} disabled={!selected || loading} className="btn-primary flex-1">
            {loading ? '...' : 'Ajouter'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ShoppingList() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [removing, setRemoving] = useState({})

  const load = () => {
    setLoading(true)
    api.get('/shopping-list/').then(r => setItems(r.data)).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const removeItem = async (item) => {
    setRemoving(r => ({ ...r, [item.product_id]: true }))
    try {
      await api.delete(`/shopping-list/remove/${item.product_id}/`)
      setItems(prev => prev.filter(i => i.product_id !== item.product_id))
      toast.success(`${item.product} retiré de la liste`)
    } catch {
      toast.error('Erreur')
    } finally {
      setRemoving(r => ({ ...r, [item.product_id]: false }))
    }
  }

  const download = async (format) => {
    try {
      const res = await api.get(`/shopping-list/export/${format}/`, { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `liste_courses.${format}`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Erreur lors de l\'export')
    }
  }

  const grouped = items.reduce((acc, item) => {
    acc[item.category] = acc[item.category] || []
    acc[item.category].push(item)
    return acc
  }, {})

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement...</div>

  return (
    <div>
      <div className="mb-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Liste de courses</h1>
            <p className="text-sm text-gray-500 mt-1">
              {items.length === 0 ? 'Aucun article' : `${items.length} article(s) — ${items.filter(i => i.source === 'manual').length} manuel(s)`}
            </p>
          </div>
          {items.length > 0 && (
            <div className="flex gap-2 flex-shrink-0">
              <button onClick={() => download('csv')} className="btn-secondary py-2 px-3">
                <TableCellsIcon className="h-4 w-4" />
                <span className="hidden sm:inline">CSV</span>
              </button>
              <button onClick={() => download('pdf')} className="btn-primary py-2 px-3">
                <DocumentTextIcon className="h-4 w-4" />
                <span className="hidden sm:inline">PDF</span>
              </button>
            </div>
          )}
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-secondary mt-3 w-full sm:w-auto">
          <PlusIcon className="h-4 w-4" />
          Ajouter un produit
        </button>
      </div>

      {items.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-4xl mb-3">🛒</p>
          <p className="text-lg font-medium text-gray-700">Liste vide</p>
          <p className="text-gray-400 text-sm mt-1">Aucun produit manquant et aucun ajout manuel.</p>
          <button onClick={() => setShowAdd(true)} className="btn-primary mt-4 mx-auto">
            <PlusIcon className="h-4 w-4" /> Ajouter un produit
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([cat, catItems]) => (
            <div key={cat} className="card p-0 overflow-hidden">
              <div className="bg-indigo-50 px-6 py-3 border-b border-indigo-100">
                <h2 className="font-semibold text-indigo-800">{cat}</h2>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="text-left px-6 py-2 text-gray-500 font-medium">Produit</th>
                    <th className="text-left px-4 py-2 text-gray-500 font-medium">Emplacement</th>
                    <th className="text-right px-4 py-2 text-gray-500 font-medium">Actuel</th>
                    <th className="text-right px-4 py-2 text-gray-500 font-medium">Minimum</th>
                    <th className="text-right px-4 py-2 text-red-500 font-medium">À acheter</th>
                    <th className="w-10 px-4 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {catItems.map((item) => (
                    <tr key={item.product_id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50">
                      <td className="px-6 py-3">
                        <span className="font-medium text-gray-900">{item.product}</span>
                        {item.source === 'manual' && (
                          <span className="ml-2 text-xs bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded-full">Manuel</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-500">{item.location || '—'}</td>
                      <td className="px-4 py-3 text-right text-gray-500">
                        {item.current !== null ? `${item.current} ${item.unit}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-500">
                        {item.minimum !== null ? item.minimum : '—'}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <span className="badge-low font-semibold">{item.needed} {item.unit}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => removeItem(item)}
                          disabled={removing[item.product_id]}
                          className="p-1.5 rounded hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors disabled:opacity-30"
                          title="Retirer de la liste"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {showAdd && <AddProductModal onClose={() => setShowAdd(false)} onDone={() => { setShowAdd(false); load() }} />}
    </div>
  )
}
