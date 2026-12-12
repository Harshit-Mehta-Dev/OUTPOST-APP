import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, Check, Copy, Eye, EyeOff, ShieldCheck } from 'lucide-react';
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
  const [phase, setPhase] = useState('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaKey, setCaptchaKey] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(() => String(location.state?.staffError || ''));
  const [busy, setBusy] = useState(false);
  const [candidate, setCandidate] = useState(null);
  const [enrollment, setEnrollment] = useState(null);
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [verifiedMfaToken, setVerifiedMfaToken] = useState('');

  const request = useCallback(async (path, session, body) => {
    const response = await fetch(`${CORE_API}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${String(session.access_token).trim().replace(/^(?:Bearer\s+)+/i, '')}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: 'no-store',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const requestError = new Error(data.error || 'Staff verification failed. Please try again.');
      requestError.status = response.status;
      requestError.code = data.code;
      throw requestError;
    }
    return data;
  }, []);

  const beginSecondFactor = useCallback(async (session, user) => {
    if (!session?.access_token || !user?.email) throw new Error('Sign-in failed. Please try again.');
    const accessToken = String(session.access_token).trim().replace(/^(?:Bearer\s+)+/i, '');
    if (accessToken.split('.').length !== 3) throw new Error('Sign-in failed. Please try again.');
    let activeSession = { ...session, access_token: accessToken };
    let access;
    let refreshedOnce = false;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        access = await request('/api/admin/access', activeSession);
        break;
      } catch (requestError) {
        if (requestError.status === 401 && activeSession.refresh_token && !refreshedOnce) {
          refreshedOnce = true;
          const refreshed = await supabase.auth.refreshSession({ refresh_token: activeSession.refresh_token });
          if (!refreshed.error && refreshed.data?.session?.access_token) {
            activeSession = refreshed.data.session;
            continue;
          }
          throw new Error('Sign-in session expired. Please choose Google sign-in again.');
        }
        const retryable = !requestError.status || requestError.status === 429 || requestError.status >= 500;
        if (retryable && attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
          continue;
        }
        if (requestError.status === 403) throw new Error('Staff sign-in failed. Check the authorized account and retry.');
        if (requestError.status === 429) throw new Error('Too many staff sign-in attempts. Wait a few minutes, then retry.');
        if (requestError.status >= 500) throw new Error('Staff security is temporarily unavailable. Please retry shortly.');
        if (requestError.status === 401) throw new Error('Your Google session could not be verified. Choose Google sign-in and try again.');
        throw new Error('Could not verify staff sign-in. Please retry.');
      }
    }
    if (!access) throw new Error('Could not verify staff sign-in. Please retry.');
    if (!['admin', 'developer'].includes(access.role)) throw new Error('Staff sign-in failed. Check the authorized account and retry.');
    setCandidate({ session: activeSession, user, role: access.role });
    setCode('');
    setError('');
    if (access.mfaEnabled) {
      setEnrollment(null);
      sessionStorage.setItem('outpost_staff_mfa_pending', 'true');
      setPhase('verify');
      return;
    }
    const setup = await request('/api/admin/mfa/setup', activeSession, {});
    setEnrollment(setup);
    sessionStorage.setItem('outpost_staff_mfa_pending', 'true');
    setPhase('enroll');
  }, [request]);

  useEffect(() => {
    let cancelled = false;
    const callbackComplete = location.state?.staffPrimaryComplete === true
      || sessionStorage.getItem('outpost_staff_primary_pending') === 'true'
      || sessionStorage.getItem('outpost_staff_mfa_pending') === 'true';
    if (!callbackComplete) return undefined;
    sessionStorage.removeItem('outpost_staff_primary_pending');
    setBusy(true);
    supabase.auth.getSession().then(async ({ data, error: sessionError }) => {
      if (sessionError || !data?.session) throw new Error('Sign-in failed. Please try again.');
      await beginSecondFactor(data.session, data.session.user);
    }).catch((err) => {
      sessionStorage.removeItem('outpost_staff_mfa_pending');
      sessionStorage.removeItem('outpost_staff_primary_pending');
      if (!cancelled) setError(err.message || 'Sign-in failed. Please try again.');
    }).finally(() => { if (!cancelled) setBusy(false); });
    return () => { cancelled = true; };
  }, [beginSecondFactor, location.state]);

  const finishLogin = useCallback((token) => {
    if (!candidate?.session || !candidate?.user || !token) throw new Error('Verification failed. Please retry.');
    localStorage.setItem('outpost_token', candidate.session.access_token);
    localStorage.setItem('outpost_staff_mfa', token);
    localStorage.setItem('outpost_staff_mode', 'true');
    sessionStorage.removeItem('outpost_staff_mfa_pending');
    localStorage.setItem('outpost_user', JSON.stringify({
      id: candidate.user.id,
      email: candidate.user.email,
      username: candidate.user.user_metadata?.username || candidate.user.user_metadata?.name || candidate.user.user_metadata?.full_name || candidate.user.email,
    }));
    navigate('/app', { replace: true, state: { staffSignInSuccess: true } });
  }, [candidate, navigate]);

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setError('');
    if (!captchaToken) { setError('Complete the security check before continuing with Google.'); return; }
    setBusy(true);
    try {
      const challenge = await fetch(`${CORE_API}/api/admin/verify-captcha`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turnstileToken: captchaToken }),
      });
      if (!challenge.ok) throw new Error('Security verification failed. Complete the check again.');
      // Always run Google OAuth here. Reusing an existing Supabase session can
      // silently authenticate a different regular-user account and skip the
      // account chooser, which sends staff back to this page after the check.
      sessionStorage.removeItem('outpost_staff_primary_pending');
      sessionStorage.removeItem('outpost_staff_mfa_pending');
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
      setError(err.message === 'Security verification failed. Complete the check again.' ? err.message : 'Sign-in failed. Please try again.');
      setCaptchaToken(''); setCaptchaKey((current) => current + 1); setBusy(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (!email.trim() || !password || !captchaToken) { setError('Enter your credentials and complete the security check.'); return; }
    setBusy(true);
    try {
      const { data, error: authError } = await signIn({ email: email.trim().toLowerCase(), password, options: { captchaToken } });
      if (authError) throw authError;
      await beginSecondFactor(data?.session, data?.user);
    } catch (err) {
      sessionStorage.removeItem('outpost_staff_mfa_pending');
      setError(err?.message === 'Invalid login credentials' ? 'Sign-in failed. Check your credentials or choose Continue with Google.' : (err?.message || 'Sign-in failed. Please try again.'));
      setCaptchaToken(''); setCaptchaKey((current) => current + 1);
    } finally { setBusy(false); }
  };

  const retryAuthenticator = async () => {
    if (busy || !candidate?.session) return;
    setBusy(true);
    setError('');
    try {
      await beginSecondFactor(candidate.session, candidate.user);
    } catch (err) {
      sessionStorage.removeItem('outpost_staff_mfa_pending');
      setError(err.message || 'Authenticator setup failed. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  const handleCodeSubmit = async (event) => {
    event.preventDefault();
    if (busy || !candidate) return;
    setError(''); setBusy(true);
    try {
      const endpoint = phase === 'enroll' ? '/api/admin/mfa/enroll' : '/api/admin/mfa/verify';
      const result = await request(endpoint, candidate.session, { code });
      setCode('');
      if (phase === 'enroll') {
        setRecoveryCodes(result.recoveryCodes || []);
        setVerifiedMfaToken(result.staffMfaToken);
        setPhase('recovery');
      } else finishLogin(result.staffMfaToken);
    } catch (err) { setError(err.message || 'Verification failed. Please retry.'); }
    finally { setBusy(false); }
  };

  const title = phase === 'credentials' ? 'Staff sign in'
    : phase === 'enroll' ? 'Set up authenticator'
      : phase === 'recovery' ? 'Save recovery codes' : 'Verify it’s you';

  return (
    <main className="auth-page staff-auth-page">
      <motion.section className="auth-card staff-auth-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: 'easeOut' }} aria-labelledby="staff-auth-title">
        <div className="staff-auth-intro">
          <div className="staff-auth-icon"><ShieldCheck size={27} aria-hidden="true" /></div>
          <p className="staff-auth-eyebrow">OUTPOST • RESTRICTED ACCESS</p>
          <h1 id="staff-auth-title" className="auth-title">{title}</h1>
          <p className="auth-subtitle staff-auth-subtitle">{phase === 'credentials' ? 'For authorized administrators and developers.' : 'A second security step protects staff tools.'}</p>
          <p className="staff-auth-note">{phase === 'credentials' ? 'Sign in with your account. Staff access is verified securely by Outpost.' : 'Use an authenticator app such as Google Authenticator, 1Password, or Microsoft Authenticator.'}</p>
        </div>

        <div className="staff-auth-actions">
          {phase === 'credentials' && <>
            <form className="auth-form staff-auth-form" onSubmit={handleSubmit}>
              <div className="form-group"><label htmlFor="staff-email">Work email</label><input id="staff-email" type="email" autoComplete="username" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} /></div>
              <div className="form-group staff-password-group"><label htmlFor="staff-password">Password</label><input id="staff-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} /><button type="button" className="staff-password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
              <div className="staff-captcha" aria-label="Security verification"><Turnstile key={captchaKey} siteKey={TURNSTILE_SITE_KEY} options={{ theme: 'dark', action: 'staff_login' }} onSuccess={setCaptchaToken} onExpire={() => setCaptchaToken('')} onError={() => { setCaptchaToken(''); setError('Security verification is unavailable. Refresh and try again.'); }} /></div>
              {error && <p className="auth-error staff-auth-error" role="alert">{error}</p>}
              {error && candidate?.session && <button type="button" className="staff-retry-button" onClick={retryAuthenticator} disabled={busy}>{busy ? 'Retrying security setup…' : 'Retry authenticator setup'}</button>}
              <button className="btn-primary auth-submit staff-auth-submit" type="submit" disabled={busy || !captchaToken}>{busy ? 'Checking sign-in…' : 'Continue securely'}</button>
            </form>
            <div className="staff-auth-or"><span>OR</span></div>
            <button type="button" className="btn-social staff-google-button" onClick={handleGoogleSignIn} disabled={busy || !captchaToken}>
              <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.73.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
              Continue with Google
            </button>
            <Link className="staff-auth-back" to="/auth"><ArrowLeft size={15} /> Back to regular sign in</Link>
          </>}

          {phase === 'enroll' && <form className="auth-form staff-auth-form staff-mfa-form" onSubmit={handleCodeSubmit}>
            <p className="staff-mfa-instructions"><strong>Step 2: create your rotating staff PIN.</strong> Scan this QR code with Google Authenticator or another authenticator app, then enter the six-digit code it generates.</p>
            {enrollment?.qrCode && <img className="staff-mfa-qr" src={enrollment.qrCode} alt="Authenticator setup QR code" />}
            {enrollment?.manualEntryKey && <details className="staff-mfa-manual"><summary>Can’t scan the QR code?</summary><code>{enrollment.manualEntryKey}</code></details>}
            <label htmlFor="staff-mfa-enroll-code">Six-digit staff PIN</label><input id="staff-mfa-enroll-code" className="staff-mfa-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
            {error && <p className="auth-error staff-auth-error" role="alert">{error}</p>}
            <button className="btn-primary auth-submit staff-auth-submit" type="submit" disabled={busy || code.length !== 6}>{busy ? 'Verifying code…' : 'Enable authenticator'}</button>
          </form>}

          {phase === 'verify' && <form className="auth-form staff-auth-form staff-mfa-form" onSubmit={handleCodeSubmit}>
            <p className="staff-mfa-instructions">Enter the current six-digit code from your authenticator app. A one-time recovery code also works.</p>
            <label htmlFor="staff-mfa-code">Authenticator or recovery code</label><input id="staff-mfa-code" className="staff-mfa-code" inputMode="text" autoComplete="one-time-code" maxLength={23} required value={code} onChange={(event) => setCode(event.target.value.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 23))} />
            {error && <p className="auth-error staff-auth-error" role="alert">{error}</p>}
            <button className="btn-primary auth-submit staff-auth-submit" type="submit" disabled={busy || code.length < 6}>{busy ? 'Verifying code…' : 'Verify and open dashboard'}</button>
          </form>}

          {phase === 'recovery' && <div className="staff-mfa-form">
            <p className="staff-mfa-instructions">Authenticator enabled. Save these one-time recovery codes somewhere private. Each code works once.</p>
            <div className="staff-recovery-codes" aria-label="One-time recovery codes">{recoveryCodes.map((value) => <code key={value}>{value}</code>)}</div>
            <button type="button" className="btn-social staff-google-button" onClick={() => Promise.resolve(navigator.clipboard?.writeText(recoveryCodes.join('\n'))).catch(() => {})}><Copy size={17} /> Copy recovery codes</button>
            <button type="button" className="btn-primary auth-submit staff-auth-submit" onClick={() => finishLogin(verifiedMfaToken)}><Check size={18} /> I’ve saved them — open dashboard</button>
          </div>}

        </div>
      </motion.section>
    </main>
  );
}
