import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import './index.css'
import { ThemeProvider } from './context/ThemeContext.jsx'
import { ErrorBoundary } from './ErrorBoundary.jsx'
import App from './App.jsx'
import './mobile.css'

const CLIENT_ID = "724286936097-natg9ao2lo3sg4budtu77dqae531b02l.apps.googleusercontent.com";

// Self-XSS Security Warning
if (typeof window !== 'undefined') {
  console.log(
    "%cSTOP!",
    "color: red; font-family: sans-serif; font-size: 4em; font-weight: bolder; text-shadow: #000 1px 1px;"
  );
  console.log(
    "%cThis is a browser feature intended for developers. If someone told you to copy-paste something here to enable an Outpost feature or 'hack' someone's account, it is a scam and will give them access to your account.",
    "color: white; background: red; font-family: sans-serif; font-size: 1.5em; padding: 10px; border-radius: 5px;"
  );
  console.log(
    "%cSee https://en.wikipedia.org/wiki/Self-XSS for more information.",
    "font-family: sans-serif; font-size: 1em; color: gray;"
  );
}

// Global Fetch Interceptor to automatically inject JWT tokens into all API requests
const originalFetch = window.fetch;
const configuredApiOrigin = new URL(import.meta.env.VITE_CORE_API_URL || (import.meta.env.PROD ? 'https://outpost-app.onrender.com' : 'http://localhost:5002')).origin;
window.fetch = async (...args) => {
  let [resource, config] = args;
  const resourceUrl = typeof resource === 'string' ? resource : resource?.url;
  let parsedUrl;
  try { parsedUrl = new URL(resourceUrl, window.location.href); } catch { parsedUrl = null; }
  const trustedApiRequest = parsedUrl
    && parsedUrl.pathname.includes('/api/')
    && [window.location.origin, configuredApiOrigin].includes(parsedUrl.origin);
  if (trustedApiRequest) {
    config = config || {};
    const headers = new Headers(config.headers || {});
    // Keep credentials explicitly supplied by auth flows (notably the fresh
    // Supabase staff token). Only attach the cached app token when absent.
    if (!headers.has('Authorization')) {
      const cachedToken = localStorage.getItem('outpost_token');
      if (cachedToken) headers.set('Authorization', `Bearer ${cachedToken}`);
    }
    const staffMfaToken = localStorage.getItem('outpost_staff_mfa');
    if (staffMfaToken && !headers.has('X-Staff-MFA')) headers.set('X-Staff-MFA', staffMfaToken);
    config.headers = headers;
  }
  const response = await originalFetch(resource, config);
  if (trustedApiRequest && response.status === 401) {
    const authFailure = await response.clone().json().catch(() => null);
    if (authFailure?.code === 'STAFF_MFA_REQUIRED') {
      localStorage.removeItem('outpost_staff_mfa');
      sessionStorage.setItem('outpost_staff_mfa_pending', 'true');
      window.location.assign(`${import.meta.env.BASE_URL}staff-login`);
    }
  }
  return response;
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <GoogleOAuthProvider clientId={CLIENT_ID}>
        <ThemeProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <App />
          </BrowserRouter>
        </ThemeProvider>
      </GoogleOAuthProvider>
    </ErrorBoundary>
  </StrictMode>
)

