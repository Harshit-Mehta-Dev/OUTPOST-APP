const jwt = require('jsonwebtoken');

/**
 * Verifies either the Cloudflare Turnstile token or the SVG Captcha text.
 */
async function verifyCaptcha(req) {
  const { turnstileToken, captchaText, captchaId } = req.body;

  // 1. If Turnstile Token is provided and Secret Key exists, verify Turnstile
  if (turnstileToken && process.env.TURNSTILE_SECRET_KEY) {
    try {
      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `secret=${encodeURIComponent(process.env.TURNSTILE_SECRET_KEY)}&response=${encodeURIComponent(turnstileToken)}`
      });
      const data = await response.json();
      return data.success;
    } catch (err) {
      console.error('Turnstile verification error:', err);
      return false; // Fallthrough to false if Turnstile explicitly failed
    }
  }

  // 2. Fallback to SVG Captcha
  if (captchaText && captchaId) {
    try {
      const secret = process.env.JWT_SECRET;
      if (!secret || secret === 'your_fallback_super_secure_sha256_string_here') return false;
      const decoded = jwt.verify(captchaId, secret);
      
      // Case-insensitive comparison
      if (decoded.text.toLowerCase() === captchaText.toLowerCase()) {
        return true;
      }
    } catch (err) {
      console.error('SVG Captcha verification error (expired or invalid):', err.message);
      return false;
    }
  }

  return false;
}

async function verifyTurnstileToken(token, expectedAction, requestOrigin) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || typeof token !== 'string' || token.length < 1 || token.length > 2048) return false;

  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token }).toString(),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const result = await response.json();
    if (!result.success || (expectedAction && result.action !== expectedAction)) return false;

    const hostnames = String(process.env.TURNSTILE_ALLOWED_HOSTNAMES || '').split(',').map((value) => value.trim().toLowerCase()).filter(Boolean);
    let originHostname = '';
    try { originHostname = new URL(requestOrigin).hostname.toLowerCase(); } catch {}
    const allowedHostnames = hostnames.length ? hostnames : [originHostname].filter(Boolean);
    if (process.env.NODE_ENV === 'production' && !allowedHostnames.length) return false;
    return !allowedHostnames.length || allowedHostnames.includes(String(result.hostname || '').toLowerCase());
  } catch (err) {
    console.error('Turnstile verification error:', err.message);
    return false;
  }
}

module.exports = { verifyCaptcha, verifyTurnstileToken };
