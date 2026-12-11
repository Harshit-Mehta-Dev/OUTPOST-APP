const supabase = require('../supabaseClient');

async function requireVerifiedSupabaseAuth(req, res, next) {
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token) return res.status(401).json({ error: 'No Supabase session token was received. Sign in again and retry.' });
  if (!supabase) return res.status(503).json({ error: 'Staff authentication is not configured on the API. Set SUPABASE_URL and SUPABASE_SERVICE_KEY in Render.' });

  // The JWT issuer is public metadata. Comparing it with the configured project
  // catches the common case where the website and API point at different projects.
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    const tokenProject = new URL(payload.iss).hostname;
    const apiProject = new URL(process.env.SUPABASE_URL).hostname;
    if (tokenProject !== apiProject) {
      return res.status(401).json({ error: `Google signed you into Supabase project ${tokenProject}, but the API is configured for ${apiProject}. Set SUPABASE_URL in Render to https://${tokenProject} and use a secret key from that same project.` });
    }
  } catch {
    // Let Supabase validate malformed/opaque session tokens below.
  }

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user?.email) {
      if (error) console.warn('[Staff auth] Supabase rejected a session token:', error.message);
      return res.status(401).json({
        error: 'Supabase rejected the session token.',
        detail: String(error?.message || error?.code || 'No user was returned').slice(0, 160),
      });
    }
    req.user = data.user;
    return next();
  } catch (err) {
    console.warn('[Staff auth] Session verification request failed:', err.message);
    return res.status(503).json({ error: 'The API could not reach Supabase to verify your session. Please retry after the API is available.' });
  }
}

module.exports = requireVerifiedSupabaseAuth;
