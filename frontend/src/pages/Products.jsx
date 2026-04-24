import { useEffect, useState } from 'react'
import { PlusIcon, PencilIcon, TrashIcon, AdjustmentsHorizontalIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../api/client'
import { useAuthStore } from '../store/authStore'
import { useDebounce } from '../hooks/useDebounce'

const UNITS = ['unité', 'kg', 'g', 'L', 'cL', 'mL', 'paquet', 'boîte', 'bouteille', 'rouleau']

function ProductModal({ product, categories, onClose, onDone }) {
  const [form, setForm] = useState({
    name: product?.name || '',
    barcode: product?.barcode || '',
    description: product?.description || '',
    unit: product?.unit || 'unité',
    category_id: product?.category_id || '',
    initial_quantity: 0,
    min_quantity: 1,
    location: '',
    expiry_date: '',
  })
  const [loading, setLoading] = useState(false)

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    const payload = {
      ...form,
      category_id: form.category_id ? parseInt(form.category_id) : null,
      initial_quantity: parseFloat(form.initial_quantity),
      min_quantity: parseFloat(form.min_quantity),
      location: form.location || null,
      expiry_date: form.expiry_date || null,
    }
    try {
      if (product) {
        await api.put(`/products/${product.id}`, payload)
        toast.success('Produit mis à jour')
      } else {
        await api.post('/products/', payload)
        toast.success('Produit créé')
      }
      onDone()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white w-full sm:max-w-md sm:rounded-xl shadow-xl rounded-t-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-gray-100">
          <h3 className="font-semibold text-base">{product ? 'Modifier le produit' : 'Nouveau produit'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            ✕
          </button>
        </div>
        <div className="p-5">
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label">Nom *</label>
              <input className="input" name="name" value={form.name} onChange={handle} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Catégorie</label>
                <select className="input" name="category_id" value={form.category_id} onChange={handle}>
                  <option value="">Sans catégorie</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Unité</label>
                <select className="input" name="unit" value={form.unit} onChange={handle}>
                  {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="label">Code-barre (optionnel)</label>
              <input className="input" name="barcode" value={form.barcode} onChange={handle} placeholder="3017620422003" />
            </div>
            <div>
              <label className="label">Description</label>
              <input className="input" name="description" value={form.description} onChange={handle} />
            </div>
            {!product && (
              <div className="space-y-3 border-t pt-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Quantité initiale</label>
                    <input className="input" type="number" name="initial_quantity" min="0" step="0.1"
                      value={form.initial_quantity} onChange={handle} />
                  </div>
                  <div>
                    <label className="label">Seuil minimum</label>
                    <input className="input" type="number" name="min_quantity" min="0" step="0.1"
                      value={form.min_quantity} onChange={handle} />
                  </div>
                </div>
                <div>
                  <label className="label">Emplacement (optionnel)</label>
                  <input className="input" name="location" value={form.location} onChange={handle}
                    placeholder="Cuisine, Cave, Garage..." />
                </div>
                <div>
                  <label className="label">Date de péremption (optionnel)</label>
                  <input className="input" type="date" name="expiry_date" value={form.expiry_date} onChange={handle} />
                </div>
              </div>
            )}
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
              <button type="submit" disabled={loading} className="btn-primary flex-1">
                {loading ? '...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default function Products() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [sort, setSort] = useState('az')
  const [showFilters, setShowFilters] = useState(false)
  const debouncedSearch = useDebounce(search, 250)
  const { user } = useAuthStore()

  const load = () => {
    Promise.all([api.get('/products/'), api.get('/categories/')]).then(([p, c]) => {
      setProducts(p.data)
      setCategories(c.data)
    }).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const deleteProduct = async (id) => {
    if (!confirm('Supprimer ce produit ?')) return
    try {
      await api.delete(`/products/${id}`)
      toast.success('Produit supprimé')
      load()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur')
    }
  }

  const filtered = products
    .filter(p => {
      const matchSearch =
        p.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        (p.category?.name || '').toLowerCase().includes(debouncedSearch.toLowerCase())
      const matchCategory = !selectedCategory || p.category_id === selectedCategory
      return matchSearch && matchCategory
    })
    .sort((a, b) => {
      if (sort === 'az') return a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })
      if (sort === 'za') return b.name.localeCompare(a.name, 'fr', { sensitivity: 'base' })
      return 0
    })

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement...</div>

  return (
    <div>
      {/* En-tête */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-gray-900">Produits</h1>
        <button onClick={() => setModal('new')} className="btn-primary">
          <PlusIcon className="h-4 w-4" /> Nouveau produit
        </button>
      </div>

      {/* Barre de recherche + bouton filtres */}
      <div className="flex gap-2 mb-3">
        <input className="input flex-1 max-w-sm" placeholder="Rechercher..."
          value={search} onChange={e => setSearch(e.target.value)} />
        <button
          onClick={() => setShowFilters(f => !f)}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${showFilters ? 'bg-primary-50 border-primary-200 text-primary-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
          <AdjustmentsHorizontalIcon className="h-4 w-4" />
          <span className="hidden sm:inline">Filtres</span>
        </button>
        <select value={sort} onChange={e => setSort(e.target.value)}
          className="input w-auto text-sm">
          <option value="az">A → Z</option>
          <option value="za">Z → A</option>
        </select>
      </div>

      {/* Filtre par catégorie */}
      {showFilters && (
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-4 px-4 sm:mx-0 sm:px-0">
          <button
            onClick={() => setSelectedCategory(null)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${!selectedCategory ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
            Tous ({products.length})
          </button>
          {categories.map(c => {
            const count = products.filter(p => p.category_id === c.id).length
            const active = selectedCategory === c.id
            return (
              <button key={c.id}
                onClick={() => setSelectedCategory(active ? null : c.id)}
                className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${active ? 'text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                style={active ? { backgroundColor: c.color } : {}}>
                <span>{c.icon}</span>
                <span>{c.name}</span>
                <span className={`text-xs ${active ? 'opacity-75' : 'text-gray-400'}`}>({count})</span>
              </button>
            )
          })}
          {categories.length === 0 && (
            <span className="text-sm text-gray-400 py-1.5">Aucune catégorie créée</span>
          )}
        </div>
      )}

      {/* Compteur de résultats */}
      <p className="text-xs text-gray-400 mb-3">
        {filtered.length} produit{filtered.length !== 1 ? 's' : ''}
        {selectedCategory && ` · ${categories.find(c => c.id === selectedCategory)?.name}`}
      </p>

      {/* Grille de produits */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((p) => (
          <div key={p.id} className="card hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  {p.category && (
                    <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                      style={{ backgroundColor: p.category.color + '22', color: p.category.color }}>
                      {p.category.icon} {p.category.name}
                    </span>
                  )}
                </div>
                <h3 className="font-semibold text-gray-900 truncate">{p.name}</h3>
                {p.description && <p className="text-sm text-gray-500 truncate">{p.description}</p>}
                <p className="text-xs text-gray-400 mt-1">Unité : {p.unit}</p>
                {p.barcode && <p className="text-xs text-gray-400">Code-barre : {p.barcode}</p>}
              </div>
              <div className="flex gap-1 ml-2 flex-shrink-0">
                <button onClick={() => setModal(p)} className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600">
                  <PencilIcon className="h-4 w-4" />
                </button>
                {user?.is_admin && (
                  <button onClick={() => deleteProduct(p.id)} className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-500">
                    <TrashIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-3 text-center py-12 text-gray-400">
            {selectedCategory ? 'Aucun produit dans cette catégorie' : 'Aucun produit trouvé'}
          </div>
        )}
      </div>

      {modal && (
        <ProductModal
          product={modal === 'new' ? null : modal}
          categories={categories}
          onClose={() => setModal(null)}
          onDone={() => { setModal(null); load() }}
        />
      )}
    </div>
  )
}
