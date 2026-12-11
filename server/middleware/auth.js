const jwt = require('jsonwebtoken');

const supabase = require('../supabaseClient');

async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access Denied: No token provided' });
  }

  const token = authHeader.split(' ')[1];

  try {
    if (supabase) {
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) {
        throw new Error('Supabase token invalid');
      }
      req.user = data.user;
    } else {
      const secret = process.env.JWT_SECRET;
      if (!secret || secret === 'your_fallback_super_secure_sha256_string_here') {
        return res.status(503).json({ error: 'Authentication is unavailable.' });
      }
      const decoded = jwt.verify(token, secret);
      req.user = decoded;
    }
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Access Denied: Invalid or expired token' });
  }
}

module.exports = requireAuth;
