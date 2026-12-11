const supabase = require('../supabaseClient');

async function requireVerifiedSupabaseAuth(req, res, next) {
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token) return res.status(401).json({ error: 'Authentication required.' });
  if (!supabase) return res.status(503).json({ error: 'Staff authentication is unavailable.' });

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user?.email) return res.status(401).json({ error: 'Authentication required.' });
    req.user = data.user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Authentication required.' });
  }
}

module.exports = requireVerifiedSupabaseAuth;
