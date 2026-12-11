const supabase = require('../supabaseClient');

async function requireVerifiedSupabaseAuth(req, res, next) {
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token) return res.status(401).json({ error: 'No Supabase session token was received. Sign in again and retry.' });
  if (!supabase) return res.status(503).json({ error: 'Staff authentication is not configured on the API. Set SUPABASE_URL and SUPABASE_SERVICE_KEY in Render.' });

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user?.email) {
      if (error) console.warn('[Staff auth] Supabase rejected a session token:', error.message);
      return res.status(401).json({ error: 'The API could not verify this Supabase session. Check that SUPABASE_URL and SUPABASE_SERVICE_KEY in Render belong to the same project used by the website, then redeploy the API.' });
    }
    req.user = data.user;
    return next();
  } catch (err) {
    console.warn('[Staff auth] Session verification request failed:', err.message);
    return res.status(503).json({ error: 'The API could not reach Supabase to verify your session. Please retry after the API is available.' });
  }
}

module.exports = requireVerifiedSupabaseAuth;
