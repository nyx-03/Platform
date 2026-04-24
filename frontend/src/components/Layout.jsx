import { useState, useEffect } from 'react'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import {
  HomeIcon, CubeIcon, TagIcon, UsersIcon, ShoppingCartIcon,
  ArrowRightOnRectangleIcon, Bars3Icon, XMarkIcon,
  BriefcaseIcon, BellIcon, PlusIcon, ListBulletIcon,
  RectangleGroupIcon, LightBulbIcon, CalendarDaysIcon,
} from '@heroicons/react/24/outline'
import { useAuthStore } from '../store/authStore'
import api from '../api/client'

const inventoryItems = [
  { to: '/inventory', label: 'Tableau de bord', icon: HomeIcon },
  { to: '/inventory/stock', label: 'Stock', icon: CubeIcon },
  { to: '/inventory/products', label: 'Produits', icon: TagIcon },
  { to: '/inventory/shopping-list', label: 'Courses', icon: ShoppingCartIcon },
]

const postulatItems = [
  { to: '/postultrack', label: 'Dashboard', icon: HomeIcon },
  { to: '/postultrack/candidatures', label: 'Candidatures', icon: ListBulletIcon },
  { to: '/postultrack/nouvelle', label: 'Nouvelle', icon: PlusIcon },
  { to: '/postultrack/notifications', label: 'Notifications', icon: BellIcon },
]

const agendaItems = [
  { to: '/agenda', label: 'Calendrier', icon: CalendarDaysIcon },
]

const projectItems = [
  { to: '/projects', label: 'Kanban', icon: RectangleGroupIcon },
  { to: '/projects/liste', label: 'Liste', icon: ListBulletIcon },
  { to: '/projects/nouveau', label: 'Nouveau projet', icon: PlusIcon },
  { to: '/projects/tags', label: 'Tags', icon: TagIcon },
]

function NavSection({ title, items, onClose }) {
  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-primary-50 text-primary-700'
        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
    }`
  return (
    <div className="mb-2">
      <p className="px-3 pt-3 pb-1 text-xs font-semibold text-gray-400 uppercase tracking-wider">{title}</p>
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to.endsWith('/inventory') || to === '/projects' || to === '/postultrack'} className={linkClass} onClick={onClose}>
          <Icon className="h-4 w-4 flex-shrink-0" />
          {label}
        </NavLink>
      ))}
    </div>
  )
}

function Sidebar({ onClose, notifCount }) {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <>
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <span className="text-xl">🍓</span>
          <span className="font-bold text-base text-primary-700">RPi Platform</span>
        </div>
        <button onClick={onClose} className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
          <XMarkIcon className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-2 py-2 overflow-y-auto">
        <NavSection title="📦 Inventaire" items={inventoryItems} onClose={onClose} />
        <NavSection
          title={`💼 PostulTrack${notifCount > 0 ? ` (${notifCount})` : ''}`}
          items={postulatItems}
          onClose={onClose}
        />
        <NavSection title="📅 Agenda" items={agendaItems} onClose={onClose} />
        <NavSection title="💡 Projets" items={projectItems} onClose={onClose} />

        {user?.is_admin && (
          <div className="mb-2">
            <p className="px-3 pt-3 pb-1 text-xs font-semibold text-gray-400 uppercase tracking-wider">Admin</p>
            {[
              { to: '/inventory/categories', label: 'Catégories', icon: TagIcon },
              { to: '/inventory/users', label: 'Utilisateurs', icon: UsersIcon },
            ].map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to}
                className={({ isActive }) => `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-primary-50 text-primary-700' : 'text-gray-600 hover:bg-gray-100'}`}
                onClick={onClose}>
                <Icon className="h-4 w-4 flex-shrink-0" />
                {label}
              </NavLink>
            ))}
          </div>
        )}
      </nav>

      <div className="px-4 py-4 border-t border-gray-100">
        <div className="flex items-center gap-3 mb-3">
          <div className="h-8 w-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-semibold text-sm flex-shrink-0">
            {user?.name?.[0]?.toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{user?.name}</p>
            <p className="text-xs text-gray-500">{user?.is_admin ? 'Administrateur' : 'Membre'}</p>
          </div>
        </div>
        <button onClick={handleLogout} className="btn-secondary w-full justify-center text-xs py-1.5">
          <ArrowRightOnRectangleIcon className="h-4 w-4" />
          Déconnexion
        </button>
      </div>
    </>
  )
}

export default function Layout({ children }) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [notifCount, setNotifCount] = useState(0)
  const location = useLocation()

  useEffect(() => { setDrawerOpen(false) }, [location.pathname])
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [drawerOpen])

  useEffect(() => {
    const fetchCount = () => {
      api.get('/notifications/unread-count/').then(r => setNotifCount(r.data.count)).catch(() => {})
    }
    fetchCount()
    // Polling toutes les 60s pour maintenir le badge à jour
    const interval = setInterval(fetchCount, 60_000)
    return () => clearInterval(interval)
  }, [location.pathname])

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <aside className="hidden lg:flex w-60 flex-shrink-0 bg-white border-r border-gray-200 flex-col">
        <Sidebar onClose={() => {}} notifCount={notifCount} />
      </aside>

      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
      )}
      <aside className={`lg:hidden fixed top-0 left-0 h-full w-72 max-w-[85vw] z-50 bg-white flex flex-col shadow-2xl transition-transform duration-300 ease-in-out ${drawerOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <Sidebar onClose={() => setDrawerOpen(false)} notifCount={notifCount} />
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-200 flex-shrink-0">
          <button onClick={() => setDrawerOpen(true)} className="p-2 rounded-lg hover:bg-gray-100 text-gray-600">
            <Bars3Icon className="h-5 w-5" />
          </button>
          <span className="text-lg">🍓</span>
          <span className="font-bold text-primary-700">RPi Platform</span>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto px-4 py-5 lg:px-6 lg:py-8 pb-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
