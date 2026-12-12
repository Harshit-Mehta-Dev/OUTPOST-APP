const { getStaffRole } = require('../utils/staffAccess');
const requireStaffMfa = require('./staffMfaAuth');

function requireAdmin(req, res, next) {
  const role = getStaffRole(req.user?.email);
  if (!role) {
    return res.status(403).json({ error: 'Staff access is not authorized for this account.' });
  }

  return requireStaffMfa(req, res, () => {
    req.staffRole = role;
    req.adminUser = req.user;
    return next();
  });
}

module.exports = requireAdmin;
