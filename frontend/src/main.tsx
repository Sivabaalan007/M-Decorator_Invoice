import React from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider, Navigate, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import App from './App.tsx'
import AuthGate from './auth/AuthGate'
import './styles/index.css'
import './styles/accordion.css'
import { auth, onUserChanged } from './auth/firebase'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<unknown | null>(auth.currentUser)
  useEffect(() => {
    const unsub = onUserChanged((u) => {
      setUser(u)
      setReady(true)
    })
    return () => unsub()
  }, [])
  if (!ready) return <div style={{ fontFamily: 'system-ui', padding: 16 }}>Loading…</div>
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

function RedirectHandler() {
  const nav = useNavigate()
  const [done, setDone] = React.useState(false)
  React.useEffect(() => {
    const unsub = onUserChanged((u) => {
      // After auth initializes, route accordingly
      setDone(true)
      if (u) nav('/home', { replace: true })
      else nav('/login', { replace: true })
    })
    return () => unsub()
  }, [nav])
  return <div style={{ fontFamily: 'system-ui', padding: 16 }}>Loading…</div>
}

const router = createBrowserRouter([
  { path: '/', element: <RedirectHandler /> },
  { path: '/login', element: <AuthGate><div /></AuthGate> },
  { path: '/home', element: (
      <ProtectedRoute>
        <AuthGate>
          <App />
        </AuthGate>
      </ProtectedRoute>
    )
  },
  { path: '*', element: <Navigate to="/home" replace /> }
])

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
)
