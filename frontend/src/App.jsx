import { useState, useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import { useAuthStore } from './store/authStore'

// Inventory
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Stock from './pages/Stock'
import Products from './pages/Products'
import Categories from './pages/Categories'
import Users from './pages/Users'
import ShoppingList from './pages/ShoppingList'

// PostulTrack
import PostulDashboard from './pages/postultrack/PostulDashboard'
import PostulList from './pages/postultrack/PostulList'
import PostulDetail from './pages/postultrack/PostulDetail'
import PostulForm from './pages/postultrack/PostulForm'
import PostulNotifications from './pages/postultrack/PostulNotifications'

// Agenda
import AgendaPage from './pages/agenda/AgendaPage'

// Browse catégories
import CategoryBrowse from './pages/CategoryBrowse'
import CategoryStock from './pages/CategoryStock'

// Projects
import ProjectKanban from './pages/projects/ProjectKanban'
import ProjectList from './pages/projects/ProjectList'
import ProjectDetail from './pages/projects/ProjectDetail'
import ProjectForm from './pages/projects/ProjectForm'
import ProjectTags from './pages/projects/ProjectTags'

export default function App() {
  const { token, setAuth } = useAuthStore()
  const [ready, setReady] = useState(!!token)

  useEffect(() => {
    if (token) { setReady(true); return }
    fetch('/api/auth/session-token/', { credentials: 'same-origin' })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => setAuth(data.access_token, data.user))
      .catch(() => {})
      .finally(() => setReady(true))
  }, [])

  if (!ready) return null

  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route path="/*" element={
        <ProtectedRoute>
          <Layout>
            <Routes>
              {/* Redirection racine → Inventory */}
              <Route path="/" element={<Navigate to="/inventory" replace />} />

              {/* ── Inventory ── */}
              <Route path="/inventory" element={<Dashboard />} />
              <Route path="/inventory/stock" element={<Stock />} />
              <Route path="/inventory/products" element={<Products />} />
              <Route path="/inventory/shopping-list" element={<ShoppingList />} />
              <Route path="/inventory/categories" element={<ProtectedRoute adminOnly><Categories /></ProtectedRoute>} />
              <Route path="/inventory/users" element={<ProtectedRoute adminOnly><Users /></ProtectedRoute>} />

              {/* ── PostulTrack ── */}
              <Route path="/postultrack" element={<PostulDashboard />} />
              <Route path="/postultrack/candidatures" element={<PostulList />} />
              <Route path="/postultrack/candidatures/:id" element={<PostulDetail />} />
              <Route path="/postultrack/candidatures/:id/modifier" element={<PostulForm />} />
              <Route path="/postultrack/nouvelle" element={<PostulForm />} />
              <Route path="/postultrack/notifications" element={<PostulNotifications />} />

              {/* ── Browse catégories ── */}
              <Route path="/inventory/browse" element={<CategoryBrowse />} />
              <Route path="/inventory/browse/:id" element={<CategoryStock />} />

              {/* ── Agenda ── */}
              <Route path="/agenda" element={<AgendaPage />} />

              {/* ── Projects ── */}
              <Route path="/projects" element={<ProjectKanban />} />
              <Route path="/projects/liste" element={<ProjectList />} />
              <Route path="/projects/nouveau" element={<ProjectForm />} />
              <Route path="/projects/tags" element={<ProjectTags />} />
              <Route path="/projects/:id" element={<ProjectDetail />} />
              <Route path="/projects/:id/modifier" element={<ProjectForm />} />

              <Route path="*" element={<Navigate to="/inventory" replace />} />
            </Routes>
          </Layout>
        </ProtectedRoute>
      } />
    </Routes>
  )
}
