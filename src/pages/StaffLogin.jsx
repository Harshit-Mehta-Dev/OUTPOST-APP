import React, { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Turnstile } from '@marsidev/react-turnstile';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import './Auth.css';

const CORE_API = import.meta.env.VITE_CORE_API_URL || (import.meta.env.PROD ? 'https://outpost-app.onrender.com' : 'http://localhost:5002');
const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAD0VEYB6AeTVN4V2';

export default function StaffLogin() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaKey, setCaptchaKey] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(() => {
    const message = location.state?.staffError;
    if (!message) return '';
    return String(message).includes('succeeded') ? 'Sign-in failed. Please try again.' : message;
  });
  const [busy, setBusy] = useState(false);

  const verifyStaffAccess = useCallback(async (session, user) => {
    if (!session?.access_token) throw new Error('No active sign-in session was returned.');
    let accessToken = String(session.access_token).trim().replace(/^(?:Bearer\s+)+/i, '');
    if (accessToken.split('.').length !== 3) throw new Error('Sign-in failed. Please try again.');
    const checkStaffAccess = (token) => fetch(`${CORE_API}/api/admin/access`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    let response = await checkStaffAccess(accessToken);
    if (response.status === 401 && session.refresh_token) {
      const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession({ refresh_token: session.refresh_token });
      const refreshedToken = refreshed?.session?.access_token;
      if (!refreshError && refreshedToken && refreshedToken.split('.').length === 3) {
        accessToken = refreshedToken;
        response = await checkStaffAccess(accessToken);
      }
    }
    const access = await response.json().catch(() => ({}));
    if (!response.ok || !['admin', 'developer'].includes(access.role)) {
      if (response.status === 403) throw new Error('Sign-in failed. Please retry or confirm staff access.');
      throw new Error('Sign-in failed. Please try again.');
    }

    localStorage.setItem('outpost_token', accessToken);
    localStorage.setItem('outpost_staff_mode', 'true');
    localStorage.setItem('outpost_user', JSON.stringify({
      id: user.id,
      email: user.email,
      username: user.user_metadata?.username || user.user_metadata?.name || user.email,
    }));
    navigate('/app', { replace: true });
  }, [navigate]);

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setError('');
    if (!captchaToken) {
      setError('Complete the security check before continuing with Google.');
      return;
    }
    setBusy(true);
    try {
      // Reuse an existing normal Google login when present; staff authorization
      // is still decided only by the server-side allowlist check.
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (currentSession?.access_token) {
        await verifyStaffAccess(currentSession, currentSession.user);
        return;
      }

      const challenge = await fetch(`${CORE_API}/api/admin/verify-captcha`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turnstileToken: captchaToken }),
      });
      if (!challenge.ok) throw new Error('Security verification failed. Complete the check again.');

      sessionStorage.setItem('outpost_staff_oauth_pending', 'true');
      localStorage.setItem('oauth_in_progress', 'true');
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth`, queryParams: { prompt: 'select_account' } },
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      sessionStorage.removeItem('outpost_staff_oauth_pending');
      localStorage.removeItem('oauth_in_progress');
      setError(err?.message === 'Security verification failed. Complete the check again.'
        ? err.message
        : 'Sign-in failed. Please try again.');
      setCaptchaToken('');
      setCaptchaKey((current) => current + 1);
      setBusy(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (!email.trim() || !password || !captchaToken) {
      setError('Enter your credentials and complete the security check.');
      return;
    }

    setBusy(true);
    try {
      const { data, error: authError } = await signIn({
        email: email.trim().toLowerCase(),
        password,
        options: { captchaToken },
      });
      if (authError) throw authError;
      if (!data?.session?.access_token) throw new Error('Sign-in needs to be completed before staff access can be checked.');

      await verifyStaffAccess(data.session, data.user);
    } catch (err) {
      setError(err?.message === 'Invalid login credentials'
        ? 'Sign-in failed. Check your credentials or choose Continue with Google.'
        : err?.message === 'Sign-in failed. Please retry or confirm staff access.'
          ? err.message
          : 'Sign-in failed. Please try again.');
      setCaptchaToken('');
      setCaptchaKey((current) => current + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page staff-auth-page">
      <motion.section
        className="auth-card staff-auth-card"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        aria-labelledby="staff-auth-title"
      >
        <div className="staff-auth-intro">
          <div className="staff-auth-icon"><ShieldCheck size={27} aria-hidden="true" /></div>
          <p className="staff-auth-eyebrow">OUTPOST • RESTRICTED ACCESS</p>
          <h1 id="staff-auth-title" className="auth-title">Staff sign in</h1>
          <p className="auth-subtitle staff-auth-subtitle">For authorized administrators and developers.</p>
          <p className="staff-auth-note">Sign in with your account. Staff access is verified securely by Outpost.</p>
        </div>

        <div className="staff-auth-actions">
        <form className="auth-form staff-auth-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="staff-email">Work email</label>
            <input id="staff-email" type="email" autoComplete="username" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="form-group staff-password-group">
            <label htmlFor="staff-password">Password</label>
            <input id="staff-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} />
            <button type="button" className="staff-password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <div className="staff-captcha" aria-label="Security verification">
            <Turnstile
              key={captchaKey}
              siteKey={TURNSTILE_SITE_KEY}
              options={{ theme: 'dark', action: 'staff_login' }}
              onSuccess={setCaptchaToken}
              onExpire={() => setCaptchaToken('')}
              onError={() => { setCaptchaToken(''); setError('Security verification is unavailable. Refresh and try again.'); }}
            />
          </div>

          {error && <p className="auth-error staff-auth-error" role="alert">{error}</p>}
          <button className="btn-primary auth-submit staff-auth-submit" type="submit" disabled={busy || !captchaToken}>
            {busy ? 'Verifying access…' : 'Continue securely'}
          </button>
        </form>

        <div className="staff-auth-or"><span>OR</span></div>
        <button type="button" className="btn-social staff-google-button" onClick={handleGoogleSignIn} disabled={busy || !captchaToken}>
          <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.73.43 3.45 1.18 4.93l3.66-2.84z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          Continue with Google
        </button>

        <Link className="staff-auth-back" to="/auth"><ArrowLeft size={15} /> Back to regular sign in</Link>
        </div>
      </motion.section>
    </main>
  );
}
