
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { onUserChanged, signOutUser, getPersistenceMode, signInEmail, signUpEmail, sendReset, signInWithGoogle } from './firebase';
import { sendEmailVerification } from 'firebase/auth';

const styles: Record<string, React.CSSProperties> = {
  screen: {
    minHeight: '100vh',
    display: 'grid',
    placeItems: 'center',
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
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
    fontSize: 'clamp(20px, 5vw, 24px)',
    lineHeight: 1.2,
    margin: 0,
    color: '#111827',
  },
  subtitle: {
    fontSize: 'clamp(12px, 3vw, 14px)',
    color: '#6b7280',
  },
  hint: {
    fontSize: 'clamp(12px, 3vw, 14px)',
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 8,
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
    color: '#4b5563',
  },
  redirectNote: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    color: '#6b7280',
    fontSize: 13,
  },
  input: {
    width: '100%',
    padding: 'clamp(10px, 3vw, 14px) clamp(12px, 3.5vw, 16px)',
    fontSize: 'clamp(14px, 3.5vw, 16px)',
    borderRadius: 12,
    border: '1.5px solid #e5e7eb',
    background: 'rgba(255,255,255,0.7)',
    outline: 'none',
    boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
    transition: 'border 0.2s',
    marginBottom: 0,
  },
};

const UserBar = ({ email, name, photoURL }: { email?: string; name?: string; photoURL?: string }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as any)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, []);

  const initials = (() => {
    const base = (name || email || 'User').trim();
    const parts = base.split(/\s+/);
    const chars = (parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '');
    return chars.toUpperCase();
  })();

  const btnId = 'userbar-avatar-btn';
  const menuId = 'userbar-menu';
  return (
    <div className="userbar" ref={ref}>
      <button
        id={btnId}
        onClick={() => setOpen(v => !v)}
        className="userbar__btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label="Account menu"
      >
        {photoURL ? (
          <img src={photoURL} alt={name ? `${name}'s avatar` : 'User avatar'} className="userbar__img" />
        ) : (
          <span className="userbar__initials" aria-hidden>{initials || 'U'}</span>
        )}
      </button>
      {open && (
        <div id={menuId} className="userbar__menu" role="menu" aria-label="Account" aria-labelledby={btnId}>
          <div className="userbar__menu-header">
            <div style={{ fontWeight: 600 }}>{name || 'Signed in'}</div>
            {email && <div style={{ fontSize: 12, color: '#6b7280' }}>{email}</div>}
          </div>
          <button onClick={() => signOutUser()} className="userbar__menu-item" role="menuitem">Sign out</button>
        </div>
      )}
    </div>
  );
};

function ResendVerification({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const resend = async () => {
    setBusy(true); setInfo(null); setErr(null);
    try {
      const { auth } = await import('./firebase');
      if (auth.currentUser) {
        await sendEmailVerification(auth.currentUser);
        setInfo('Verification email resent. Please check your inbox or spam folder.');
      } else {
        setErr('No user found to verify.');
      }
    } catch (e: any) {
      setErr(e?.message || 'Failed to resend verification email.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ marginTop: 10 }}>
      <button type="button" onClick={resend} disabled={busy} style={{ ...styles.googleBtn, borderRadius: 10 }}>
        {busy ? 'Sending…' : 'Resend verification email'}
      </button>
      {info && <div style={{ color: '#065f46', fontSize: 13, marginTop: 6 }}>{info}</div>}
      {err && <div style={{ color: '#b91c1c', fontSize: 13, marginTop: 6 }}>{err}</div>}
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
  const [verificationSent, setVerificationSent] = useState(false);
  const [focus, setFocus] = useState<'email' | 'password' | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null); setInfo(null); setBusy(true);
    try {
      if (mode === 'signin') {
        await signInEmail(email, password);
      } else {
        await signUpEmail(email, password);
        // Automatically send verification email after signup
        const { auth } = await import('./firebase');
        if (auth.currentUser) {
          await sendEmailVerification(auth.currentUser);
          setInfo('Verification email sent. Please check your inbox.');
          setVerificationSent(true);
        } else {
          setErr('No user found to verify.');
        }
      }
    } catch (e: any) {
      setErr(e?.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const onReset = async () => {
    setErr(null); setInfo(null); setBusy(true);
    try {
      await sendReset(email);
      setInfo('Password reset email sent. Check your inbox.');
    } catch (e: any) {
      setErr(e?.message || 'Failed to send reset email.');
    } finally {
      setBusy(false);
    }
  };

  const onGoogleSignIn = async () => {
    setErr(null); setInfo(null); setBusy(true);
    try {
      await signInWithGoogle();
      // The onUserChanged listener in AuthGate will handle the redirect automatically
    } catch (e: any) {
      if (e.code === 'auth/account-exists-with-different-credential') {
        setErr('An account with this email already exists. Please sign in using your password.');
      } else {
        setErr(e?.message || 'Google Sign-In failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} style={{ display: 'grid', gap: 18 }}>
      <input
        placeholder="Email"
        type="email"
        value={email}
        onFocus={() => setFocus('email')}
        onBlur={() => setFocus(null)}
        onChange={e => setEmail(e.target.value)}
        required
        style={styles.input}
      />
      <input
        placeholder="Password"
        type="password"
        value={password}
        onFocus={() => setFocus('password')}
        onBlur={() => setFocus(null)}
        onChange={e => setPassword(e.target.value)}
        required
        style={styles.input}
      />
      <button
        type="submit"
        disabled={busy}
        style={{
          ...styles.googleBtn,
          fontSize: 'clamp(14px, 4vw, 16px)',
          padding: 'clamp(10px, 3vw, 14px) 0',
          borderRadius: 12,
          background: 'rgba(255,255,255,0.85)',
          boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
          fontWeight: 600,
          letterSpacing: 0.2,
        }}
      >
        {mode === 'signin' ? 'Sign in' : 'Create account'}
      </button>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'space-between', marginTop: 2 }}>
        <button
          type="button"
          onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
          style={{ ...styles.signOutBtn, borderRadius: 12, fontSize: 13, background: 'rgba(255,255,255,0.85)', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}
        >
          {mode === 'signin' ? 'Need an account? Sign up' : 'Have an account? Sign in'}
        </button>
        <button
          type="button"
          onClick={onReset}
          style={{ ...styles.signOutBtn, borderRadius: 12, fontSize: 13, background: 'rgba(255,255,255,0.85)', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}
        >
          Forgot password?
        </button>
      </div>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '4px 0' }}>
        <hr style={{ flex: 1, border: 'none', borderTop: '1px solid #e5e7eb' }} />
        <span style={{ fontSize: 13, color: '#9ca3af' }}>or</span>
        <hr style={{ flex: 1, border: 'none', borderTop: '1px solid #e5e7eb' }} />
      </div>

      <button
        type="button"
        onClick={onGoogleSignIn}
        disabled={busy}
        style={styles.googleBtn}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
        </svg>
        Continue with Google
      </button>
      {err && <div style={{ color: '#b91c1c', fontSize: 12 }}>{err}</div>}
      {info && <div style={{ color: '#065f46', fontSize: 12 }}>{info}</div>}
    </form>
  );
}

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [redirecting, setRedirecting] = useState(false);
  const [user, setUser] = useState<null | { displayName: string | null; email: string | null; photoURL?: string | null }>(null);
  const [emailVerified, setEmailVerified] = useState<boolean | null>(null);
  const [showVerifyPrompt, setShowVerifyPrompt] = useState(false);
  const nav = useNavigate();

  useEffect(() => {
    let initialEmitted = false;
    const unsub = onUserChanged(async (u) => {
      if (!initialEmitted) initialEmitted = true;
      setUser(u ? { displayName: u.displayName, email: u.email, photoURL: (u as any)?.photoURL || null } : null);
      setLoading(false);
      if (u) {
        setEmailVerified((u as any)?.emailVerified ?? null);
        if ((u as any)?.emailVerified) {
          setRedirecting(true); // Indicate a redirect is in progress
          nav('/home', { replace: true });
        } else {
          setShowVerifyPrompt(true);
        }
      } else {
        setShowVerifyPrompt(false);
      }
    });
    return () => unsub();
  }, [nav]);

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

  if (showVerifyPrompt && emailVerified === false) {
    return (
      <div style={styles.screen}>
        <div style={{ ...styles.card, textAlign: 'center', padding: 32 }}>
          <img src="/mlogo.png" alt="Logo" style={{ width: 60, marginBottom: 16 }} />
          <h2 style={{ color: '#111827', fontSize: 20, marginBottom: 8 }}>Verify your email</h2>
          <div style={{ color: '#6b7280', fontSize: 15, marginBottom: 18 }}>
            We've sent a verification email to <b>{user.email}</b>.<br />
            Please check your inbox or spam folder and click the link to activate your account.
          </div>
          <ResendVerification email={user.email || ''} />
          <button onClick={() => signOutUser()} style={{ ...styles.signOutBtn, marginTop: 18 }}>Sign out</button>
        </div>
      </div>
    );
  }

  return (
    <>
        <UserBar email={user.email || undefined} name={user.displayName || undefined} photoURL={user.photoURL || undefined} />
        {children}
    </>
  );
}
