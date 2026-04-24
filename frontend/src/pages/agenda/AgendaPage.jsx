import { useState, useEffect, useCallback, useRef } from 'react'
import {
  ChevronLeftIcon, ChevronRightIcon, PlusIcon,
  ArrowUpTrayIcon, CalendarDaysIcon,
} from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'
import api from '../../api/client'
import EventModal from './EventModal'
import { PageState } from '../../components/PageState'

const DAYS_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
const MONTHS_FR = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
]

// Génère les 42 cases du calendrier (6 semaines × 7 jours, lundi en premier)
function buildGrid(year, month) {
  const first = new Date(year, month, 1)
  const last = new Date(year, month + 1, 0)

  // Jour de la semaine du 1er (lundi = 0)
  let startDow = first.getDay()
  startDow = startDow === 0 ? 6 : startDow - 1

  const days = []

  // Jours du mois précédent
  for (let i = startDow - 1; i >= 0; i--) {
    days.push({ date: new Date(year, month, -i), current: false })
  }
  // Jours du mois
  for (let d = 1; d <= last.getDate(); d++) {
    days.push({ date: new Date(year, month, d), current: true })
  }
  // Jours du mois suivant
  while (days.length < 42) {
    const n = days.length - startDow - last.getDate() + 1
    days.push({ date: new Date(year, month + 1, n), current: false })
  }
  return days
}

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
}

export default function AgendaPage() {
  const today = new Date()
  const [cur, setCur] = useState({ year: today.getFullYear(), month: today.getMonth() })
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [modal, setModal] = useState(null) // { event } | { day } | null
  const fileRef = useRef()

  const fetch = useCallback(() => {
    setLoading(true)
    setError(null)
    // Inclure un peu avant/après pour les jours de remplissage du calendrier
    const start = new Date(cur.year, cur.month - 1, 15).toISOString()
    const end = new Date(cur.year, cur.month + 2, 15).toISOString()
    api.get(`/agenda/?start=${start}&end=${end}`)
      .then(r => setEvents(Array.isArray(r.data) ? r.data : (r.data.results ?? [])))
      .catch(e => setError(e.response?.data?.detail || 'Erreur de chargement'))
      .finally(() => setLoading(false))
  }, [cur])

  useEffect(() => { fetch() }, [fetch])

  const prev = () => setCur(c => c.month === 0
    ? { year: c.year - 1, month: 11 }
    : { year: c.year, month: c.month - 1 })

  const next = () => setCur(c => c.month === 11
    ? { year: c.year + 1, month: 0 }
    : { year: c.year, month: c.month + 1 })

  const days = buildGrid(cur.year, cur.month)

  // Regrouper les événements par jour
  const byDay = {}
  events.forEach(ev => {
    const k = dateKey(new Date(ev.start))
    if (!byDay[k]) byDay[k] = []
    byDay[k].push(ev)
  })

  const handleImport = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    try {
      const r = await api.post('/agenda/import/', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const msg = `${r.data.imported} événement(s) importé(s)`
        + (r.data.skipped ? ` · ${r.data.skipped} ignoré(s)` : '')
      toast.success(msg)
      fetch()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Erreur d\'import')
    }
    e.target.value = ''
  }

  if (error) return <PageState error={error} onRetry={fetch} />

  return (
    <div>
      {/* En-tête */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <CalendarDaysIcon className="h-6 w-6 text-primary-600" />
          <h1 className="text-2xl font-bold text-gray-900">
            {MONTHS_FR[cur.month]} {cur.year}
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setCur({ year: today.getFullYear(), month: today.getMonth() })}
            className="btn-secondary text-sm py-1.5 px-3">
            Aujourd'hui
          </button>
          <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
            <button onClick={prev} className="p-2 hover:bg-gray-100 text-gray-500 transition-colors">
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
            <button onClick={next} className="p-2 hover:bg-gray-100 text-gray-500 transition-colors border-l border-gray-200">
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>
          <input ref={fileRef} type="file" accept=".ics" className="hidden" onChange={handleImport} />
          <button onClick={() => fileRef.current?.click()}
            className="btn-secondary text-sm py-1.5 gap-1.5"
            title="Importer un fichier .ics (Google, Apple, Outlook)">
            <ArrowUpTrayIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Importer .ics</span>
          </button>
          <button onClick={() => setModal({ day: today })} className="btn-primary text-sm py-1.5 gap-1.5">
            <PlusIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Ajouter</span>
          </button>
        </div>
      </div>

      {/* Grille calendrier */}
      <div className="card p-0 overflow-hidden">
        {/* En-têtes des jours */}
        <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-100">
          {DAYS_FR.map(d => (
            <div key={d} className="py-2.5 text-center text-xs font-semibold text-gray-400 uppercase tracking-wider">
              {d}
            </div>
          ))}
        </div>

        {loading ? (
          <div className="py-20 text-center text-gray-400">Chargement du calendrier…</div>
        ) : (
          <div className="grid grid-cols-7">
            {days.map(({ date, current: isCurrent }, idx) => {
              const key = dateKey(date)
              const dayEvents = byDay[key] || []
              const isToday = sameDay(date, today)
              const isWeekend = date.getDay() === 0 || date.getDay() === 6

              return (
                <div
                  key={idx}
                  onClick={() => setModal({ day: date })}
                  className={[
                    'min-h-[90px] p-1.5 border-b border-r border-gray-100 cursor-pointer',
                    'transition-colors hover:bg-primary-50/30',
                    !isCurrent && 'bg-gray-50/60',
                    isWeekend && isCurrent && 'bg-amber-50/20',
                    idx % 7 === 6 && 'border-r-0',
                  ].filter(Boolean).join(' ')}
                >
                  {/* Numéro du jour */}
                  <div className="flex justify-end mb-0.5">
                    <span className={[
                      'text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full',
                      isToday
                        ? 'bg-primary-600 text-white font-bold'
                        : isCurrent ? 'text-gray-800' : 'text-gray-300',
                    ].join(' ')}>
                      {date.getDate()}
                    </span>
                  </div>

                  {/* Événements */}
                  <div className="space-y-0.5">
                    {dayEvents.slice(0, 3).map(ev => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={e => { e.stopPropagation(); setModal({ event: ev }) }}
                        className="w-full text-left text-xs px-1.5 py-0.5 rounded truncate text-white font-medium hover:opacity-80 transition-opacity"
                        style={{ backgroundColor: ev.color || '#6366f1' }}
                        title={ev.title}
                      >
                        {!ev.all_day && (
                          <span className="opacity-80 mr-1">
                            {new Date(ev.start).toLocaleTimeString('fr-FR', {
                              hour: '2-digit', minute: '2-digit',
                            })}
                          </span>
                        )}
                        {ev.title}
                      </button>
                    ))}
                    {dayEvents.length > 3 && (
                      <p className="text-xs text-gray-400 px-1">
                        +{dayEvents.length - 3} autre{dayEvents.length - 3 > 1 ? 's' : ''}
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Aide import */}
      <p className="mt-3 text-xs text-gray-400 text-center">
        Importez vos événements depuis Google Agenda, Apple Calendrier ou Outlook via un fichier <strong>.ics</strong>
      </p>

      {/* Modal */}
      {modal && (
        <EventModal
          event={modal.event || null}
          defaultDay={modal.day || null}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); fetch() }}
          onDeleted={() => { setModal(null); fetch() }}
        />
      )}
    </div>
  )
}
