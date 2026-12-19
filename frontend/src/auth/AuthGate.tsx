import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, Eye, EyeOff, Lock, LogIn, LogOut, Mail, Send, UserPlus } from 'lucide-react';
import {
  auth,
  onUserChanged,
  signOutUser,
  getPersistenceMode,
  onPersistenceModeChange,
  signInEmail,
  signUpEmail,
  sendReset,
  signInWithGoogle,
  resolveGoogleRedirectResult,
} from './firebase';
import { sendEmailVerification } from 'firebase/auth';
import '../styles/auth.css';

const BRAND_LOGO_URL = `${import.meta.env.BASE_URL}mlogo.png`;

/* ─────────────────────────── Brand Icon ────────────────── */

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
    const onDoc = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('touchstart', onDoc, { passive: true });
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('touchstart', onDoc);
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
        type="button"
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
            {email && <div className="subtitle">{email}</div>}
          </div>
          <button type="button" onClick={() => signOutUser()} className="userbar__menu-item" role="menuitem">
            <LogOut size={15} aria-hidden /> Sign out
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
            <Send size={15} aria-hidden /> Resend verification email
          </span>
        )}
      </button>
      {info && <div className="auth-msg auth-msg--success">{info}</div>}
      {err && <div className="auth-msg auth-msg--error">{err}</div>}
    </div>
  );
}

/* ─────────────────────── AuthForm ──────────────────────── */
function AuthForm({ redirectError }: { redirectError?: string | null }) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(redirectError || null);
  const [info, setInfo] = useState<string | null>(null);
  const [showPw, setShowPw] = useState(false);

  useEffect(() => {
    if (redirectError) setErr(redirectError);
  }, [redirectError]);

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
              <Mail size={16} />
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
              <Lock size={16} />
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
              {showPw ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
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
              {isSignup ? <UserPlus size={16} aria-hidden /> : <LogIn size={16} aria-hidden />}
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
  const [persistenceMode, setPersistenceMode] = useState(() => getPersistenceMode());
  const [redirectError, setRedirectError] = useState<string | null>(null);
  const nav = useNavigate();
  const location = useLocation();

  useEffect(() => {
    return onPersistenceModeChange(setPersistenceMode);
  }, []);

  useEffect(() => {
    resolveGoogleRedirectResult().catch((e: any) => {
      if (e?.code === 'auth/account-exists-with-different-credential') {
        setRedirectError('An account with this email already exists. Please sign in with your password.');
      } else if (e?.message) {
        setRedirectError(e.message);
      }
    });
  }, []);

  useEffect(() => {
    const unsub = onUserChanged(async (u) => {
      setUser(u ? { displayName: u.displayName, email: u.email, photoURL: (u as any)?.photoURL || null } : null);
      setLoading(false);
      if (u) {
        setEmailVerified((u as any)?.emailVerified ?? null);
        if ((u as any)?.emailVerified) {
          if (location.pathname !== '/home') {
            setRedirecting(true);
            nav('/home', { replace: true });
          }
        } else {
          setShowVerifyPrompt(true);
        }
      } else {
        setShowVerifyPrompt(false);
      }
    });
    return () => unsub();
  }, [nav, location.pathname]);

  /* ── Loading ── */
  if (loading) {
    return (
      <div className="auth-screen" aria-live="polite" aria-label="Loading">
        <div className="auth-loading-wrap">
          <div className="auth-loading-logo">
            <img src={BRAND_LOGO_URL} alt="M Decorator logo" />
          </div>
          <div className="auth-loading-ring" aria-hidden />
          <div className="auth-loading-text">Loading M Decorator…</div>
        </div>
      </div>
    );
  }

  /* ── Login form ── */
  if (!user) {
    return (
      <div className="auth-screen" aria-label="Sign in to M Decorator">
        <div className="auth-card" role="main">
          {/* Brand */}
          <div className="auth-brand">
            <div className="auth-logo-wrap">
              <img src={BRAND_LOGO_URL} alt="M Decorator logo" />
            </div>
            <div className="auth-brand-text">
              <h1>M Decorator</h1>
              <div className="auth-tagline">Beautiful invoices, effortlessly.</div>
            </div>
          </div>

          {/* Auth form */}
          <AuthForm redirectError={redirectError} />

          {/* Extras */}
          {persistenceMode === 'memory' && (
            <div className="auth-memory-warn" role="alert" style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle size={16} aria-hidden /> Your browser is blocking storage — sign-in won't persist. Try normal mode.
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
            <Mail size={28} />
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
