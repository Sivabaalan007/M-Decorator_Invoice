import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  onUserChanged,
  signOutUser,
  getPersistenceMode,
  signInEmail,
  signUpEmail,
  sendReset,
  signInWithGoogle,
} from './firebase';
import { sendEmailVerification } from 'firebase/auth';
import '../styles/auth.css';

/* ─────────────────────────── Icons ─────────────────────── */
const IconMail = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);
const IconLock = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);
const IconEye = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
const IconEyeOff = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
);
const IconCheck = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);
const IconUserPlus = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M19 8v6M22 11h-6" />
  </svg>
);
const IconLogIn = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
    <polyline points="10 17 15 12 10 7" />
    <line x1="15" y1="12" x2="3" y2="12" />
  </svg>
);
const IconSend = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" />
  </svg>
);
const IconAlertTriangle = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

const GoogleSVG = () => (
  <svg className="auth-google-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      fill="#4285F4"
    />
    <path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      fill="#FBBC05"
    />
    <path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      fill="#EA4335"
    />
  </svg>
);

/* ─────────────────────── UserBar ─────────────────────────── */
const UserBar = ({ email, name, photoURL }: { email?: string; name?: string; photoURL?: string }) => {
  const [open, setOpen] = useState(false);
  const [failedPhotoURL, setFailedPhotoURL] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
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
        onClick={() => setOpen((v) => !v)}
        className="userbar__btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label="Account menu"
      >
        {photoURL && failedPhotoURL !== photoURL ? (
          <img
            key={photoURL}
            src={photoURL}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setFailedPhotoURL(photoURL)}
            className="userbar__img"
          />
        ) : (
          <span className="userbar__initials" aria-hidden>
            {initials || 'U'}
          </span>
        )}
      </button>
      {open && (
        <div id={menuId} className="userbar__menu" role="menu" aria-label="Account" aria-labelledby={btnId}>
          <div className="userbar__menu-header">
            <div style={{ fontWeight: 600 }}>{name || 'Signed in'}</div>
            {email && <div style={{ fontSize: 12, color: '#6b7280' }}>{email}</div>}
          </div>
          <button onClick={() => signOutUser()} className="userbar__menu-item" role="menuitem">
            Sign out
          </button>
        </div>
      )}
    </div>
  );
};

/* ─────────────────── ResendVerification ────────────────── */
function ResendVerification({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const resend = async () => {
    setBusy(true);
    setInfo(null);
    setErr(null);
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
    <div style={{ marginTop: 10, display: 'grid', gap: 10 }}>
      <button type="button" onClick={resend} disabled={busy} className="auth-resend-btn">
        {busy ? (
          <>
            <span className="auth-btn-spinner" style={{ display: 'inline-block', marginRight: 8 }} />
            Sending…
          </>
        ) : (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <IconSend /> Resend verification email
          </span>
        )}
      </button>
      {info && <div className="auth-msg auth-msg--success">{info}</div>}
      {err && <div className="auth-msg auth-msg--error">{err}</div>}
    </div>
  );
}

/* ─────────────────────── AuthForm ──────────────────────── */
function AuthForm() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [showPw, setShowPw] = useState(false);

  const isSignup = mode === 'signup';

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setInfo(null);
    setBusy(true);
    try {
      if (mode === 'signin') {
        await signInEmail(email, password);
      } else {
        await signUpEmail(email, password);
        const { auth } = await import('./firebase');
        if (auth.currentUser) {
          await sendEmailVerification(auth.currentUser);
          setInfo('Account created! Verification email sent — check your inbox.');
        } else {
          setErr('No user found to verify.');
        }
      }
    } catch (e: any) {
      setErr(e?.message || 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const onReset = async () => {
    if (!email) {
      setErr('Enter your email address first.');
      return;
    }
    setErr(null);
    setInfo(null);
    setBusy(true);
    try {
      await sendReset(email);
      setInfo('Password reset email sent — check your inbox.');
    } catch (e: any) {
      setErr(e?.message || 'Failed to send reset email.');
    } finally {
      setBusy(false);
    }
  };

  const onGoogleSignIn = async () => {
    setErr(null);
    setInfo(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      // onUserChanged listener will detect the signed-in user and navigate to /home.
    } catch (e: any) {
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') {
        // User closed the popup — not an error worth showing
      } else if (e.code === 'auth/account-exists-with-different-credential') {
        setErr('An account with this email already exists. Please sign in with your password.');
      } else if (e.code === 'auth/popup-blocked') {
        setErr('Popup was blocked by your browser. Please allow popups for this site and try again.');
      } else {
        setErr(e?.message || 'Google Sign-In failed. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {/* Mode Toggle Pills */}
      <div className="auth-mode-pills" role="tablist" aria-label="Sign in or Sign up">
        <button
          type="button"
          role="tab"
          aria-selected={!isSignup}
          className={`auth-mode-pill${!isSignup ? ' active' : ''}`}
          onClick={() => {
            setMode('signin');
            setErr(null);
            setInfo(null);
          }}
          id="auth-tab-signin"
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isSignup}
          className={`auth-mode-pill${isSignup ? ' active' : ''}`}
          onClick={() => {
            setMode('signup');
            setErr(null);
            setInfo(null);
          }}
          id="auth-tab-signup"
        >
          Create Account
        </button>
      </div>

      <form onSubmit={onSubmit} className="auth-form" noValidate>
        {/* Email */}
        <div className="auth-field">
          <label className="auth-field-label" htmlFor="auth-email">
            Email address
          </label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon" aria-hidden>
              <IconMail />
            </span>
            <input
              id="auth-email"
              className="auth-input"
              placeholder="you@example.com"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck="false"
              required
              aria-label="Email address"
            />
          </div>
        </div>

        {/* Password */}
        <div className="auth-field">
          <label className="auth-field-label" htmlFor="auth-password">
            Password
          </label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon" aria-hidden>
              <IconLock />
            </span>
            <input
              id="auth-password"
              className="auth-input"
              placeholder={isSignup ? 'Create a strong password' : 'Enter your password'}
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              required
              aria-label="Password"
              style={{ paddingRight: 44 }}
            />
            <button
              type="button"
              className="auth-pw-toggle"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
            >
              {showPw ? <IconEyeOff /> : <IconEye />}
            </button>
          </div>
        </div>

        {/* Submit */}
        <button
          id="auth-submit-btn"
          type="submit"
          disabled={busy}
          className="auth-submit-btn"
          aria-label={isSignup ? 'Create account' : 'Sign in'}
        >
          {busy ? (
            <>
              <span className="auth-btn-spinner" />
              {isSignup ? 'Creating account…' : 'Signing in…'}
            </>
          ) : (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {isSignup ? <IconUserPlus /> : <IconLogIn />}
              {isSignup ? 'Create Account' : 'Sign In'}
            </span>
          )}
        </button>

        {/* Helper links */}
        <div className="auth-links-row">
          <button
            type="button"
            className="auth-link-btn"
            onClick={onReset}
            disabled={busy}
            aria-label="Forgot password"
          >
            Forgot password?
          </button>
          <button
            type="button"
            className={`auth-link-btn primary`}
            onClick={() => {
              setMode(isSignup ? 'signin' : 'signup');
              setErr(null);
              setInfo(null);
            }}
            disabled={busy}
          >
            {isSignup ? 'Already have an account?' : 'No account yet?'}
          </button>
        </div>

        {/* Messages */}
        {err && (
          <div className="auth-msg auth-msg--error" role="alert">
            {err}
          </div>
        )}
        {info && (
          <div className="auth-msg auth-msg--success" role="status">
            {info}
          </div>
        )}

        {/* Divider */}
        <div className="auth-divider" aria-hidden>
          <div className="auth-divider-line" />
          <span>or</span>
          <div className="auth-divider-line" />
        </div>

        {/* Google */}
        <button
          id="auth-google-btn"
          type="button"
          onClick={onGoogleSignIn}
          disabled={busy}
          className="auth-google-btn"
          aria-label="Continue with Google"
        >
          <GoogleSVG />
          Continue with Google
        </button>
      </form>
    </>
  );
}

/* ─────────────────── AuthGate (main) ───────────────────── */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [redirecting, setRedirecting] = useState(false);
  const [user, setUser] = useState<null | {
    displayName: string | null;
    email: string | null;
    photoURL?: string | null;
  }>(null);
  const [emailVerified, setEmailVerified] = useState<boolean | null>(null);
  const [showVerifyPrompt, setShowVerifyPrompt] = useState(false);
  const nav = useNavigate();

  useEffect(() => {
    const unsub = onUserChanged(async (u) => {
      setUser(u ? { displayName: u.displayName, email: u.email, photoURL: (u as any)?.photoURL || null } : null);
      setLoading(false);
      if (u) {
        setEmailVerified((u as any)?.emailVerified ?? null);
        if ((u as any)?.emailVerified) {
          setRedirecting(true);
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

  /* ── Loading ── */
  if (loading) {
    return (
      <div className="auth-screen" aria-live="polite" aria-label="Loading">
        <div className="auth-loading-wrap">
          <div className="auth-loading-logo">
            <img src="/mlogo.png" alt="M Decorator logo" />
          </div>
          <div className="auth-loading-ring" aria-hidden />
          <div className="auth-loading-text">Loading M Decorator…</div>
        </div>
      </div>
    );
  }

  /* ── Login form ── */
  if (!user) {
    const mode = getPersistenceMode();
    return (
      <div className="auth-screen" aria-label="Sign in to M Decorator">
        <div className="auth-card" role="main">
          {/* Brand */}
          <div className="auth-brand">
            <div className="auth-logo-wrap">
              <img src="/mlogo.png" alt="M Decorator logo" />
            </div>
            <div className="auth-brand-text">
              <h1>M Decorator</h1>
              <div className="auth-tagline">Beautiful invoices, effortlessly.</div>
            </div>
          </div>

          {/* Auth form */}
          <AuthForm />

          {/* Extras */}
          {mode === 'memory' && (
            <div className="auth-memory-warn" role="alert" style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <IconAlertTriangle /> Your browser is blocking storage — sign-in won't persist. Try normal mode.
            </div>
          )}
          {redirecting && (
            <div className="auth-redirect-note" aria-live="polite">
              <span className="auth-redirect-spinner" />
              Redirecting…
            </div>
          )}

          <div className="auth-footer-hint">Secured with Firebase Auth · Your data stays private</div>
        </div>
      </div>
    );
  }

  /* ── Email verification prompt ── */
  if (showVerifyPrompt && emailVerified === false) {
    return (
      <div className="auth-screen" aria-label="Verify your email">
        <div className="auth-card auth-verify-card" role="main">
          <div className="auth-verify-icon" aria-hidden>
            <IconMail />
          </div>
          <h2 className="auth-verify-title">Verify your email</h2>
          <p className="auth-verify-desc">
            We've sent a verification link to <b>{user.email}</b>.<br />
            Check your inbox or spam folder and click the link to activate your account.
          </p>

          {/* Progress bar (visual hint) */}
          <div className="auth-progress-bar" aria-hidden>
            <div className="auth-progress-fill" />
          </div>

          <ResendVerification email={user.email || ''} />

          <button
            type="button"
            onClick={() => signOutUser()}
            className="auth-google-btn"
            style={{ marginTop: 14 }}
            aria-label="Sign out"
          >
            Sign out
          </button>

          <div className="auth-footer-hint" style={{ marginTop: 20 }}>
            Didn't receive it? Check spam or resend above.
          </div>
        </div>
      </div>
    );
  }

  /* ── Authenticated ── */
  return (
    <>
      <UserBar
        email={user.email || undefined}
        name={user.displayName || undefined}
        photoURL={user.photoURL || undefined}
      />
      {children}
    </>
  );
}
