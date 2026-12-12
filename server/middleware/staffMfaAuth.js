const { getStaffRole } = require('../utils/staffAccess');
const { verifyStaffMfaToken } = require('../utils/staffMfa');

function requireStaffMfa(req, res, next) {
  const role = getStaffRole(req.user?.email);
  if (!role) return next();
  try {
    const token = String(req.get('x-staff-mfa') || '');
    if (!token || !verifyStaffMfaToken(token, req.user.email, role)) {
      return res.status(401).json({ error: 'Complete staff authenticator verification to continue.', code: 'STAFF_MFA_REQUIRED' });
    }
    req.staffRole = role;
    return next();
  } catch {
    return res.status(401).json({ error: 'Complete staff authenticator verification to continue.', code: 'STAFF_MFA_REQUIRED' });
  }
}

module.exports = requireStaffMfa;
