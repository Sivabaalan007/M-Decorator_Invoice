import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { onUserChanged, signOutUser, getPersistenceMode, signInEmail, signUpEmail, sendReset } from './firebase';

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [redirecting] = useState(false);
  const [user, setUser] = useState<null | { displayName: string | null; email: string | null; photoURL?: string | null }>(null);
  const nav = useNavigate();

  useEffect(() => {
    let initialEmitted = false;
    const unsub = onUserChanged(async (u) => {
      if (!initialEmitted) initialEmitted = true;
      setUser(u ? { displayName: u.displayName, email: u.email, photoURL: (u as any)?.photoURL || null } : null);
      setLoading(false);
      if (u) {
        // Ensure we leave /login when a user appears
        nav('/home', { replace: true });
      }
    });
    return () => unsub();
  }, []);

  if (loading) {
    return (
      <div style={styles.screen}>
        <div style={styles.loadingCard}>
          <div style={styles.spinner} aria-hidden />
          <div style={styles.loadingText}>Loading…</div>
        </div>
      </div>
    );
  }

  if (!user) {
  const mode = getPersistenceMode();
    return (
      <div style={styles.screen}>
        <div style={styles.card}>
          <div style={styles.brandRow}>
            <div style={styles.logoChip}>
              <img src="/mlogo.png" alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            <div>
              <h1 style={styles.title}>M Decorator</h1>
              <div style={styles.subtitle}>Sign in to continue</div>
            </div>
          </div>

          <AuthForm />

          <div style={styles.hint}>Use your email and password to sign in.</div>
          {mode === 'memory' && (
            <div style={{ marginTop: 8, background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B', padding: 8, borderRadius: 8, fontSize: 12 }}>
              Your browser is blocking storage; sign-in cannot persist. Please try normal mode.
            </div>
          )}
          {redirecting && (
            <div style={styles.redirectNote}>
              <div style={styles.spinnerSm} aria-hidden />
              Processing…
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <UserBar email={user.email || undefined} name={user.displayName || undefined} photoURL={user.photoURL || undefined} />
      {children}
    </div>
  );
}

function UserBar({ email, name, photoURL }: { email?: string; name?: string; photoURL?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as any)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, []);
  const initials = (name || email || 'U').trim().slice(0, 2).toUpperCase();
  return (
    <div style={styles.userBar} ref={ref}>
      <button onClick={() => setOpen(v => !v)} style={styles.avatarBtn} aria-label="Account menu">
        {photoURL ? (
          <img src={photoURL} alt="avatar" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
        ) : (
          <span style={styles.avatarText}>{initials}</span>
        )}
      </button>
      {open && (
        <div style={styles.menu} role="menu" aria-label="Account">
          <div style={styles.menuHeader}>
            <div style={{ fontWeight: 600 }}>{name || 'Signed in'}</div>
            {email && <div style={{ fontSize: 12, color: '#6b7280' }}>{email}</div>}
          </div>
          <button onClick={() => signOutUser()} style={styles.menuItem}>Sign out</button>
        </div>
      )}
    </div>
  );
}

function AuthForm() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null); setInfo(null); setBusy(true);
    try {
      if (mode === 'signin') await signInEmail(email, password);
      else await signUpEmail(email, password);
    } catch (e: any) {
      setErr(e?.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };
  const onReset = async () => {
    setErr(null); setInfo(null); setBusy(true);
    try { await sendReset(email); setInfo('Password reset email sent. Check your inbox.'); }
    catch (e: any) { setErr(e?.message || 'Failed to send reset email.'); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={onSubmit} style={{ display: 'grid', gap: 10 }}>
      <input placeholder="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
      <input placeholder="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
      <button type="submit" disabled={busy} style={styles.googleBtn}>{mode === 'signin' ? 'Sign in' : 'Create account'}</button>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}>
        <button type="button" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')} style={{ ...styles.signOutBtn, borderRadius: 10 }}>
          {mode === 'signin' ? 'Need an account? Sign up' : 'Have an account? Sign in'}
        </button>
        <button type="button" onClick={onReset} style={{ ...styles.signOutBtn, borderRadius: 10 }}>Forgot password?</button>
      </div>
      {err && <div style={{ color: '#b91c1c', fontSize: 12 }}>{err}</div>}
      {info && <div style={{ color: '#065f46', fontSize: 12 }}>{info}</div>}
    </form>
  );
}

const styles: Record<string, React.CSSProperties> = {
  screen: {
    minHeight: '100vh',
    display: 'grid',
    placeItems: 'center',
    fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, Helvetica, Arial, sans-serif',
    background: 'linear-gradient(135deg, var(--accent, #ff7f50) 0%, var(--accent-2, #fff0f4) 100%)',
    padding: 16,
  },
  card: {
    width: 'min(92vw, 420px)',
    background: '#ffffff',
    borderRadius: 16,
    boxShadow: '0 10px 30px rgba(0,0,0,0.12)',
    padding: 20,
  },
  brandRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  logoChip: {
    width: 56,
    height: 56,
    borderRadius: 14,
    background: '#fff',
    border: '1px solid #fde2e8',
    display: 'grid',
    placeItems: 'center',
    overflow: 'hidden',
  },
  title: {
    fontSize: 22,
    lineHeight: 1.2,
    margin: 0,
    color: '#111827',
  },
  subtitle: {
    fontSize: 13,
    color: '#6b7280',
  },
  googleBtn: {
    width: '100%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: '12px 14px',
    borderRadius: 10,
    border: '1px solid #e5e7eb',
    background: '#ffffff',
    color: '#111827',
    cursor: 'pointer',
    marginTop: 8,
  },
  hint: {
    marginTop: 10,
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
  },
  redirectNote: {
    marginTop: 12,
    display: 'inline-flex',
    gap: 8,
    alignItems: 'center',
    fontSize: 12,
    color: '#6b7280',
  },
  loadingCard: {
    background: '#ffffff',
    borderRadius: 12,
    padding: '16px 18px',
    boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  spinner: {
    width: 18,
    height: 18,
    borderRadius: '50%',
    border: '2px solid #fde2e8',
    borderTopColor: '#f43f5e',
    animation: 'spin 1s linear infinite',
  },
  spinnerSm: {
    width: 14,
    height: 14,
    borderRadius: '50%',
    border: '2px solid #e5e7eb',
    borderTopColor: '#9ca3af',
    animation: 'spin 1s linear infinite',
  },
  loadingText: { fontSize: 14, color: '#6b7280' },
  userBar: {
    position: 'fixed',
    top: 12,
    right: 12,
    zIndex: 10,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  userText: { font: '12px/1.4 system-ui', color: '#6b7280' },
  signOutBtn: {
    cursor: 'pointer',
    padding: '6px 10px',
    borderRadius: 8,
    border: '1px solid #e5e7eb',
    background: '#fff',
  },
  avatarBtn: {
    width: 36,
    height: 36,
    borderRadius: '50%',
    border: '1px solid #e5e7eb',
    background: '#fff',
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
  },
  avatarText: {
    fontSize: 12,
    fontWeight: 700,
    color: '#111827',
  },
  menu: {
    position: 'absolute',
    top: 48,
    right: 0,
    width: 220,
    background: '#fff',
    border: '1px solid #e5e7eb',
    borderRadius: 12,
    boxShadow: '0 10px 30px rgba(0,0,0,0.12)'
  },
  menuHeader: {
    padding: '10px 12px',
    borderBottom: '1px solid #f3f4f6'
  },
  menuItem: {
    width: '100%',
    textAlign: 'left' as const,
    background: '#fff',
    border: 'none',
    padding: '10px 12px',
    cursor: 'pointer'
  }
};
