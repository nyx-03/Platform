import { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { ArrowLeftIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../../api/client'

const STATUTS = [
  ['envoyee', 'Envoyée'], ['en_attente', 'En attente'], ['relancee', 'Relancée'],
  ['entretien', 'Entretien'], ['acceptee', 'Acceptée'], ['refusee', 'Refusée'],
  ['expiree', 'Expirée'], ['abandonnee', 'Abandonnée'],
]

const today = new Date().toISOString().split('T')[0]

const EMPTY = {
  entreprise: '', poste: '', url_offre: '', date_postulation: today,
  localisation: '', salaire: '', notes: '', date_relance: '', statut: 'envoyee',
}

export default function PostulForm() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY)
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!isEdit) return
    api.get(`/postulations/${id}/`).then(r => {
      const d = r.data
      setForm({
        entreprise: d.entreprise || '',
        poste: d.poste || '',
        url_offre: d.url_offre || '',
        date_postulation: d.date_postulation || today,
        localisation: d.localisation || '',
        salaire: d.salaire || '',
        notes: d.notes || '',
        date_relance: d.date_relance || '',
        statut: d.statut || 'envoyee',
      })
    }).finally(() => setLoading(false))
  }, [id])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.entreprise.trim() || !form.poste.trim()) {
      toast.error('Entreprise et poste sont requis')
      return
    }
    if (form.url_offre) {
      try { new URL(form.url_offre) } catch {
        toast.error('URL de l\'offre invalide (doit commencer par https://…)')
        return
      }
    }
    setSaving(true)
    const payload = { ...form, date_relance: form.date_relance || null }
    try {
      if (isEdit) {
        await api.patch(`/postulations/${id}/`, payload)
        toast.success('Candidature mise à jour')
        navigate(`/postultrack/candidatures/${id}`)
      } else {
        const r = await api.post('/postulations/', payload)
        toast.success('Candidature créée')
        navigate(`/postultrack/candidatures/${r.data.id}`)
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur lors de la sauvegarde')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement…</div>

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link to={isEdit ? `/postultrack/candidatures/${id}` : '/postultrack/candidatures'}
          className="p-2 rounded-lg hover:bg-gray-100 text-gray-400">
          <ArrowLeftIcon className="h-5 w-5" />
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">
          {isEdit ? 'Modifier la candidature' : 'Nouvelle candidature'}
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="form-label">Entreprise *</label>
            <input type="text" className="form-input" value={form.entreprise}
              onChange={e => set('entreprise', e.target.value)} required />
          </div>
          <div>
            <label className="form-label">Poste *</label>
            <input type="text" className="form-input" value={form.poste}
              onChange={e => set('poste', e.target.value)} required />
          </div>
        </div>

        <div>
          <label className="form-label">URL de l'offre</label>
          <input type="url" className="form-input" value={form.url_offre}
            onChange={e => set('url_offre', e.target.value)} placeholder="https://…" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="form-label">Date candidature</label>
            <input type="date" className="form-input" value={form.date_postulation}
              onChange={e => set('date_postulation', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Statut</label>
            <select className="form-input" value={form.statut} onChange={e => set('statut', e.target.value)}>
              {STATUTS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="form-label">Localisation</label>
            <input type="text" className="form-input" value={form.localisation}
              onChange={e => set('localisation', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Salaire</label>
            <input type="text" className="form-input" value={form.salaire}
              onChange={e => set('salaire', e.target.value)} placeholder="ex: 35-40k€" />
          </div>
        </div>

        <div>
          <label className="form-label">Date de relance</label>
          <input type="date" className="form-input" value={form.date_relance}
            onChange={e => set('date_relance', e.target.value)} />
        </div>

        <div>
          <label className="form-label">Notes</label>
          <textarea className="form-input" rows={4} value={form.notes}
            onChange={e => set('notes', e.target.value)} placeholder="Contacts, impressions, suivi…" />
        </div>

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={saving} className="btn-primary flex-1">
            {saving ? 'Enregistrement…' : isEdit ? 'Mettre à jour' : 'Créer la candidature'}
          </button>
          <Link to={isEdit ? `/postultrack/candidatures/${id}` : '/postultrack/candidatures'}
            className="btn-secondary">
            Annuler
          </Link>
        </div>
      </form>
    </div>
  )
}
