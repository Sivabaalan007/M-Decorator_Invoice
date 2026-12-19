import React, { Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider, useNavigate } from 'react-router-dom';
import { auth, onUserChanged } from './auth/firebase';
import ErrorBoundary from './components/ErrorBoundary';
import Loader from './components/Loader';
import { registerServiceWorker } from './pwa/registerSW';
import './styles/index.css';
import './styles/modern-accordion.css';
import './styles/workbench.css';

registerServiceWorker();

const App = lazy(() => import('./App.tsx'));
const AuthGate = lazy(() => import('./auth/AuthGate'));

interface ProtectedRouteProps {
  readonly children: React.ReactNode;
}

function ProtectedRoute({ children }: ProtectedRouteProps) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<unknown>(auth.currentUser);
  useEffect(() => {
    const unsub = onUserChanged((u) => {
      setUser(u);
      setReady(true);
    });
    return () => unsub();
  }, []);
  if (!ready) return <Loader text="Loading, please wait..." />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RedirectHandler() {
  const nav = useNavigate();
  React.useEffect(() => {
    const unsub = onUserChanged((u) => {
      // After auth initializes, route accordingly
      if (u) nav('/home', { replace: true });
      else nav('/login', { replace: true });
    });
    return () => unsub();
  }, [nav]);
  return <Loader text="Loading, please wait..." />;
}

const router = createBrowserRouter([
  { path: '/', element: <RedirectHandler /> },
  {
    path: '/login',
    element: (
      <Suspense fallback={<Loader text="Loading, please wait..." />}>
        <AuthGate>
          <div />
        </AuthGate>
      </Suspense>
    ),
  },
  {
    path: '/home',
    element: (
      <ProtectedRoute>
        <Suspense fallback={<Loader text="Loading, please wait..." />}>
          <AuthGate>
            <App />
          </AuthGate>
        </Suspense>
      </ProtectedRoute>
    ),
  },
  { path: '*', element: <Navigate to="/home" replace /> },
]);

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <RouterProvider router={router} />
    </ErrorBoundary>
  </React.StrictMode>
);
