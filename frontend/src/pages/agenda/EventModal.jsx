import { useState } from 'react'
import { XMarkIcon, TrashIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../../api/client'

const COLORS = [
  { value: '#6366f1', label: 'Indigo' },
  { value: '#3b82f6', label: 'Bleu' },
  { value: '#22c55e', label: 'Vert' },
  { value: '#ef4444', label: 'Rouge' },
  { value: '#f59e0b', label: 'Ambre' },
  { value: '#ec4899', label: 'Rose' },
  { value: '#8b5cf6', label: 'Violet' },
  { value: '#14b8a6', label: 'Turquoise' },
  { value: '#f97316', label: 'Orange' },
  { value: '#64748b', label: 'Gris' },
]

const pad = n => String(n).padStart(2, '0')

function toDatetimeLocal(isoStr) {
  if (!isoStr) return ''
  const d = new Date(isoStr)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function toDateLocal(isoStr) {
  if (!isoStr) return ''
  const d = new Date(isoStr)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function defaultStart(day) {
  if (!day) return ''
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T09:00`
}

function defaultEnd(day) {
  if (!day) return ''
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T10:00`
}

export default function EventModal({ event, defaultDay, onClose, onSaved, onDeleted }) {
  const isEdit = !!event

  const initForm = () => {
    if (event) {
      return {
        title: event.title || '',
        description: event.description || '',
        location: event.location || '',
        start: event.all_day ? toDateLocal(event.start) : toDatetimeLocal(event.start),
        end: event.all_day ? toDateLocal(event.end) : toDatetimeLocal(event.end),
        all_day: event.all_day ?? false,
        color: event.color || '#6366f1',
      }
    }
    return {
      title: '',
      description: '',
      location: '',
      start: defaultStart(defaultDay),
      end: defaultEnd(defaultDay),
      all_day: false,
      color: '#6366f1',
    }
  }

  const [form, setForm] = useState(initForm)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const toggleAllDay = (val) => {
    setForm(f => ({
      ...f,
      all_day: val,
      start: val
        ? (f.start.includes('T') ? f.start.split('T')[0] : f.start)
        : (f.start.includes('T') ? f.start : f.start + 'T09:00'),
      end: val
        ? (f.end.includes('T') ? f.end.split('T')[0] : f.end)
        : (f.end.includes('T') ? f.end : f.end + 'T10:00'),
    }))
  }

  const toISO = (str, allDay) => {
    if (!str) return null
    // Pour journée entière : on fixe à midi pour éviter les problèmes de timezone
    const suffix = allDay ? 'T12:00:00' : ''
    return new Date(str + suffix).toISOString()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) { toast.error('Le titre est requis'); return }

    const payload = {
      title: form.title.trim(),
      description: form.description,
      location: form.location,
      start: toISO(form.start, form.all_day),
      end: toISO(form.end, form.all_day),
      all_day: form.all_day,
      color: form.color,
    }

    setSaving(true)
    try {
      if (isEdit) {
        await api.patch(`/agenda/${event.id}/`, payload)
        toast.success('Événement modifié')
      } else {
        await api.post('/agenda/', payload)
        toast.success('Événement créé')
      }
      onSaved()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur lors de la sauvegarde')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Supprimer cet événement ?')) return
    setDeleting(true)
    try {
      await api.delete(`/agenda/${event.id}/`)
      toast.success('Événement supprimé')
      onDeleted()
    } catch {
      toast.error('Erreur lors de la suppression')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">
            {isEdit ? 'Modifier l\'événement' : 'Nouvel événement'}
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">

          {/* Titre */}
          <div>
            <label className="form-label">Titre *</label>
            <input type="text" className="form-input" autoFocus required
              value={form.title} onChange={e => set('title', e.target.value)}
              placeholder="Nom de l'événement" />
          </div>

          {/* Journée entière */}
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input type="checkbox" className="rounded border-gray-300 text-primary-600 h-4 w-4"
              checked={form.all_day} onChange={e => toggleAllDay(e.target.checked)} />
            <span className="text-sm text-gray-700">Journée entière</span>
          </label>

          {/* Début / Fin */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label">Début</label>
              <input required className="form-input"
                type={form.all_day ? 'date' : 'datetime-local'}
                value={form.start} onChange={e => set('start', e.target.value)} />
            </div>
            <div>
              <label className="form-label">Fin</label>
              <input required className="form-input"
                type={form.all_day ? 'date' : 'datetime-local'}
                value={form.end} onChange={e => set('end', e.target.value)} />
            </div>
          </div>

          {/* Lieu */}
          <div>
            <label className="form-label">Lieu</label>
            <input type="text" className="form-input"
              value={form.location} onChange={e => set('location', e.target.value)}
              placeholder="Adresse ou lieu" />
          </div>

          {/* Description */}
          <div>
            <label className="form-label">Description</label>
            <textarea className="form-input" rows={3}
              value={form.description} onChange={e => set('description', e.target.value)}
              placeholder="Notes, détails…" />
          </div>

          {/* Couleur */}
          <div>
            <label className="form-label">Couleur</label>
            <div className="flex gap-2 flex-wrap mt-1">
              {COLORS.map(({ value, label }) => (
                <button key={value} type="button" title={label}
                  onClick={() => set('color', value)}
                  className={`w-7 h-7 rounded-full transition-all ${
                    form.color === value ? 'ring-2 ring-offset-2 ring-gray-600 scale-110' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: value }} />
              ))}
            </div>
          </div>

          {/* Créateur (en mode édition) */}
          {isEdit && event.created_by_name && (
            <p className="text-xs text-gray-400">
              Créé par <span className="font-medium">{event.created_by_name}</span>
            </p>
          )}

          {/* Boutons */}
          <div className="flex gap-2 pt-2 border-t border-gray-100">
            {isEdit && (
              <button type="button" onClick={handleDelete} disabled={deleting}
                className="p-2.5 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 transition-colors disabled:opacity-40">
                <TrashIcon className="h-4 w-4" />
              </button>
            )}
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? 'Enregistrement…' : isEdit ? 'Mettre à jour' : 'Créer'}
            </button>
            <button type="button" onClick={onClose} className="btn-secondary">
              Annuler
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
