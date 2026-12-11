import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaKey, setCaptchaKey] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (!email.trim() || !password || !captchaToken) {
      setError('Enter your credentials and complete the security check.');
      return;
    }

    setBusy(true);
    let authenticatedThisAttempt = false;
    try {
      const { data, error: authError } = await signIn({
        email: email.trim().toLowerCase(),
        password,
        options: { captchaToken },
      });
      if (authError) throw authError;
      authenticatedThisAttempt = Boolean(data?.session?.access_token);
      if (!data?.session?.access_token) throw new Error('Sign-in needs to be completed before staff access can be checked.');

      const accessResponse = await fetch(`${CORE_API}/api/admin/access`, {
        headers: { Authorization: `Bearer ${data.session.access_token}` },
        cache: 'no-store',
      });
      const access = await accessResponse.json().catch(() => ({}));
      if (!accessResponse.ok || !['admin', 'developer'].includes(access.role)) {
        await supabase.auth.signOut();
        throw new Error('This account is not enabled for staff access.');
      }

      localStorage.setItem('outpost_token', data.session.access_token);
      localStorage.setItem('outpost_user', JSON.stringify({
        id: data.user.id,
        email: data.user.email,
        username: data.user.user_metadata?.username || data.user.user_metadata?.name || data.user.email,
      }));
      navigate('/app', { replace: true });
    } catch (err) {
      if (authenticatedThisAttempt) await supabase.auth.signOut().catch(() => {});
      setError(err?.message || 'Staff sign-in failed. Please try again.');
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
        <div className="staff-auth-icon"><ShieldCheck size={27} aria-hidden="true" /></div>
        <p className="staff-auth-eyebrow">OUTPOST • RESTRICTED ACCESS</p>
        <h1 id="staff-auth-title" className="auth-title">Staff sign in</h1>
        <p className="auth-subtitle staff-auth-subtitle">For authorized administrators and developers.</p>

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

        <Link className="staff-auth-back" to="/auth"><ArrowLeft size={15} /> Back to regular sign in</Link>
      </motion.section>
    </main>
  );
}
