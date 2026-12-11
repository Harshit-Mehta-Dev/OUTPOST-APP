const supabase = require('../supabaseClient');

async function requireVerifiedSupabaseAuth(req, res, next) {
  const authorization = req.headers.authorization || '';
  const token = authorization.replace(/^(?:Bearer\s+)+/i, '').trim();
  if (!token) return res.status(401).json({ error: 'Please sign in again to continue.' });
  if (!supabase) {
    console.error('[Staff auth] Supabase server credentials are not configured.');
    return res.status(503).json({ error: 'Staff sign-in is temporarily unavailable. Please try again later.' });
  }

  if (token.split('.').length !== 3) {
    console.warn(`[Staff auth] Invalid access-token format received: segments=${token.split('.').length}, length=${token.length}`);
    return res.status(401).json({ error: 'Outpost could not verify this sign-in session. Please sign out and try again.' });
  }

  // The JWT issuer is public metadata. Comparing it with the configured project
  // catches the common case where the website and API point at different projects.
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    const tokenProject = new URL(payload.iss).hostname;
    const apiProject = new URL(process.env.SUPABASE_URL).hostname;
    if (tokenProject !== apiProject) {
      console.warn(`[Staff auth] Supabase project mismatch: session=${tokenProject}, api=${apiProject}`);
      return res.status(401).json({ error: 'Outpost could not verify this sign-in session. Please sign out and try again.' });
    }
  } catch {
    // Let Supabase validate malformed/opaque session tokens below.
  }

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user?.email) {
      if (error) console.warn('[Staff auth] Supabase rejected a session token:', error.message);
      return res.status(401).json({ error: 'Outpost could not verify this sign-in session. Please sign out and try again.' });
    }
    req.user = data.user;
    return next();
  } catch (err) {
    console.warn('[Staff auth] Session verification request failed:', err.message);
    return res.status(503).json({ error: 'Staff sign-in is temporarily unavailable. Please try again later.' });
  }
}

module.exports = requireVerifiedSupabaseAuth;
