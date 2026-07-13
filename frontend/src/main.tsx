import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider, useNavigate } from 'react-router-dom';
import App from './App.tsx';
import AuthGate from './auth/AuthGate';
import { auth, onUserChanged } from './auth/firebase';
import ErrorBoundary from './components/ErrorBoundary';
import Loader from './components/Loader';
import './styles/modern-accordion.css';
import './styles/index.css';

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
      <AuthGate>
        <div />
      </AuthGate>
    ),
  },
  {
    path: '/home',
    element: (
      <ProtectedRoute>
        <AuthGate>
          <App />
        </AuthGate>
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
