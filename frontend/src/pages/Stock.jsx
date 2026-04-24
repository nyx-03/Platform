import { useEffect, useState } from 'react'
import { PlusIcon, PencilIcon, XMarkIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../api/client'
import { useDebounce } from '../hooks/useDebounce'

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white w-full sm:max-w-sm sm:rounded-xl shadow-xl sm:mx-4
                      rounded-t-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-gray-100">
          <h3 className="font-semibold text-base">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

function MovementModal({ stock, onClose, onDone }) {
  const [type, setType] = useState('in')
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/stock/movement/', { product_id: stock.product_id, type, quantity: parseFloat(qty), note })
      toast.success('Mouvement enregistré')
      onDone()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal title={stock.product.name} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex rounded-lg bg-gray-100 p-1">
          {[['in', '↑ Entrée'], ['out', '↓ Sortie']].map(([v, l]) => (
            <button key={v} type="button" onClick={() => setType(v)}
              className={`flex-1 rounded-md py-2.5 text-sm font-medium transition-colors ${type === v ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}>
              {l}
            </button>
          ))}
        </div>
        <div>
          <label className="label">Quantité ({stock.product.unit})</label>
          <input className="input text-lg py-3" type="number" min="0.01" step="0.01"
            value={qty} onChange={e => setQty(e.target.value)} required inputMode="decimal" />
        </div>
        <div>
          <label className="label">Note (optionnel)</label>
          <input className="input" value={note} onChange={e => setNote(e.target.value)} placeholder="Ex: courses du marché" />
        </div>
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
          <button type="submit" disabled={loading} className="btn-primary flex-1 py-3">
            {loading ? '...' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function EditStockModal({ stock, onClose, onDone }) {
  const [min, setMin] = useState(stock.min_quantity)
  const [location, setLocation] = useState(stock.location || '')
  const [loading, setLoading] = useState(false)

  // Gestion des lots de péremption
  const [batches, setBatches] = useState(stock.batches || [])
  const [deletedIds, setDeletedIds] = useState([])
  const [newBatches, setNewBatches] = useState([])
  const [batchForm, setBatchForm] = useState({ quantity: '', expiry_date: '' })

  const addBatch = () => {
    if (!batchForm.expiry_date || !batchForm.quantity) return
    setNewBatches(prev => [...prev, { ...batchForm }])
    setBatchForm({ quantity: '', expiry_date: '' })
  }

  const removeExisting = (id) => {
    setBatches(prev => prev.filter(b => b.id !== id))
    setDeletedIds(prev => [...prev, id])
  }

  const removeNew = (idx) => setNewBatches(prev => prev.filter((_, i) => i !== idx))

  const fmtDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('fr-FR')

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await api.put(`/stock/${stock.id}`, { min_quantity: parseFloat(min), location })
      await Promise.all(deletedIds.map(id => api.delete(`/stock/batches/${id}`)))
      await Promise.all(newBatches.map(b => api.post(`/stock/${stock.id}/batches`, {
        quantity: parseFloat(b.quantity),
        expiry_date: b.expiry_date,
      })))
      toast.success('Stock mis à jour')
      onDone()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur lors de la mise à jour')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal title={`Paramètres — ${stock.product.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label">Seuil minimum d'alerte</label>
          <input className="input text-lg py-3" type="number" min="0" step="0.1"
            value={min} onChange={e => setMin(e.target.value)} required inputMode="decimal" />
        </div>
        <div>
          <label className="label">Emplacement</label>
          <input className="input" value={location} onChange={e => setLocation(e.target.value)}
            placeholder="Cuisine, Cave, Garage..." />
        </div>

        {/* Dates de péremption par lot */}
        <div>
          <label className="label">Dates de péremption</label>
          <div className="space-y-1.5 mb-2">
            {batches.map(b => (
              <div key={b.id} className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2">
                <span className="flex-1 text-sm font-medium">{fmtDate(b.expiry_date)}</span>
                <span className="text-xs text-gray-400">{b.quantity} {stock.product.unit}</span>
                <button type="button" onClick={() => removeExisting(b.id)}
                  className="text-gray-300 hover:text-red-500 transition-colors ml-1">
                  <XMarkIcon className="h-4 w-4" />
                </button>
              </div>
            ))}
            {newBatches.map((b, i) => (
              <div key={i} className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                <span className="flex-1 text-sm font-medium text-green-800">{fmtDate(b.expiry_date)}</span>
                <span className="text-xs text-green-600">{b.quantity} {stock.product.unit}</span>
                <button type="button" onClick={() => removeNew(i)}
                  className="text-green-300 hover:text-red-500 transition-colors ml-1">
                  <XMarkIcon className="h-4 w-4" />
                </button>
              </div>
            ))}
            {batches.length === 0 && newBatches.length === 0 && (
              <p className="text-xs text-gray-400 py-1 pl-1">Aucune date enregistrée</p>
            )}
          </div>

          {/* Formulaire d'ajout de lot */}
          <div className="flex gap-2">
            <input type="number" placeholder={`Qté (${stock.product.unit})`}
              className="input flex-1 text-sm" min="0.01" step="0.01"
              value={batchForm.quantity}
              onChange={e => setBatchForm(f => ({ ...f, quantity: e.target.value }))}
            />
            <input type="date" className="input flex-1 text-sm"
              value={batchForm.expiry_date}
              onChange={e => setBatchForm(f => ({ ...f, expiry_date: e.target.value }))}
            />
            <button type="button" onClick={addBatch}
              disabled={!batchForm.quantity || !batchForm.expiry_date}
              className="h-10 w-10 flex items-center justify-center rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-30 flex-shrink-0 transition-colors">
              <PlusIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
          <button type="submit" disabled={loading} className="btn-primary flex-1 py-3">
            {loading ? '...' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function expiryLabel(dateStr) {
  if (!dateStr) return null
  const days = Math.round((new Date(dateStr + 'T00:00:00') - new Date()) / 86400000)
  if (days < 0) return { text: 'Périmé !', cls: 'text-red-600 bg-red-50' }
  if (days === 0) return { text: "Périme aujourd'hui", cls: 'text-red-600 bg-red-50' }
  if (days <= 3) return { text: `J-${days}`, cls: 'text-orange-600 bg-orange-50' }
  if (days <= 7) return { text: `J-${days}`, cls: 'text-yellow-600 bg-yellow-50' }
  return { text: new Date(dateStr + 'T00:00:00').toLocaleDateString('fr-FR'), cls: 'text-gray-400 bg-gray-50' }
}

function nearestExpiry(batches) {
  if (!batches?.length) return null
  return batches.reduce((min, b) => b.expiry_date < min.expiry_date ? b : min).expiry_date
}

function StockCard({ s, onMovement, onEdit }) {
  const isLow = s.quantity < s.min_quantity
  const expiry = expiryLabel(nearestExpiry(s.batches))
  const batchCount = s.batches?.length || 0

  return (
    <div className={`bg-white rounded-xl border p-4 ${isLow ? 'border-red-200' : 'border-gray-100'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-gray-900 truncate">{s.product.name}</p>
          <p className="text-xs text-gray-400 mt-0.5">
            {s.product.category?.name || '—'}{s.location ? ` · ${s.location}` : ''}
          </p>
          {expiry && (
            <span className={`inline-block text-xs px-1.5 py-0.5 rounded-full mt-1 font-medium ${expiry.cls}`}>
              📅 {expiry.text}
              {batchCount > 1 && <span className="ml-1 opacity-70">· {batchCount} lots</span>}
            </span>
          )}
        </div>
        {isLow
          ? <span className="badge-low flex-shrink-0">Manquant</span>
          : <span className="badge-ok flex-shrink-0">OK</span>
        }
      </div>
      <div className="flex items-center justify-between mt-3">
        <div>
          <span className={`text-2xl font-bold ${isLow ? 'text-red-600' : 'text-green-600'}`}>
            {s.quantity}
          </span>
          <span className="text-sm text-gray-400 ml-1">{s.product.unit}</span>
          <span className="text-xs text-gray-300 ml-2">/ min {s.min_quantity}</span>
        </div>
        <div className="flex gap-2">
          <button onClick={() => onEdit(s)}
            className="p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-500 active:scale-95 transition-transform">
            <PencilIcon className="h-4 w-4" />
          </button>
          <button onClick={() => onMovement(s)}
            className="p-2.5 rounded-xl bg-primary-50 hover:bg-primary-100 text-primary-600 active:scale-95 transition-transform">
            <PlusIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Stock() {
  const [stocks, setStocks] = useState([])
  const [loading, setLoading] = useState(true)
  const [movement, setMovement] = useState(null)
  const [editing, setEditing] = useState(null)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 250)

  const load = () => {
    api.get('/stock/').then(r => setStocks(r.data)).finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])

  const filtered = stocks.filter(s =>
    s.product.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
    (s.product.category?.name || '').toLowerCase().includes(debouncedSearch.toLowerCase())
  )

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement...</div>

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-4">Gestion du stock</h1>

      <input className="input max-w-sm mb-4" placeholder="Rechercher un produit..."
        value={search} onChange={e => setSearch(e.target.value)} />

      {/* Vue carte sur mobile */}
      <div className="grid gap-3 sm:hidden">
        {filtered.map(s => (
          <StockCard key={s.id} s={s} onMovement={setMovement} onEdit={setEditing} />
        ))}
        {filtered.length === 0 && (
          <p className="text-center py-12 text-gray-400">Aucun résultat</p>
        )}
      </div>

      {/* Vue tableau sur desktop */}
      <div className="hidden sm:block card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[700px]">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-6 py-3 text-gray-500 font-medium">Produit</th>
                <th className="text-left px-4 py-3 text-gray-500 font-medium">Catégorie</th>
                <th className="text-left px-4 py-3 text-gray-500 font-medium">Emplacement</th>
                <th className="text-right px-4 py-3 text-gray-500 font-medium">Stock</th>
                <th className="text-right px-4 py-3 text-gray-500 font-medium">Minimum</th>
                <th className="text-left px-4 py-3 text-gray-500 font-medium">Péremption</th>
                <th className="text-center px-4 py-3 text-gray-500 font-medium">Statut</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const isLow = s.quantity < s.min_quantity
                const exp = expiryLabel(nearestExpiry(s.batches))
                return (
                  <tr key={s.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap">{s.product.name}</td>
                    <td className="px-4 py-4 text-gray-500 whitespace-nowrap">{s.product.category?.name || '—'}</td>
                    <td className="px-4 py-4 text-gray-500 whitespace-nowrap">{s.location || '—'}</td>
                    <td className={`px-4 py-4 text-right font-semibold whitespace-nowrap ${isLow ? 'text-red-600' : 'text-green-600'}`}>
                      {s.quantity} <span className="text-gray-400 font-normal">{s.product.unit}</span>
                    </td>
                    <td className="px-4 py-4 text-right text-gray-500 whitespace-nowrap">{s.min_quantity}</td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      {exp ? (
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${exp.cls}`}>
                          {exp.text}
                          {s.batches?.length > 1 && <span className="ml-1 opacity-60">·{s.batches.length}</span>}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-4 text-center">
                      {isLow ? <span className="badge-low">Manquant</span> : <span className="badge-ok">OK</span>}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1 justify-end">
                        <button onClick={() => setMovement(s)} className="p-1.5 rounded-lg hover:bg-primary-50 text-primary-600" title="Entrée / Sortie">
                          <PlusIcon className="h-4 w-4" />
                        </button>
                        <button onClick={() => setEditing(s)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500" title="Paramètres">
                          <PencilIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="px-6 py-12 text-center text-gray-400">Aucun résultat</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {movement && <MovementModal stock={movement} onClose={() => setMovement(null)} onDone={() => { setMovement(null); load() }} />}
      {editing && <EditStockModal stock={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); load() }} />}
    </div>
  )
}
