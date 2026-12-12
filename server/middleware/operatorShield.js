const { getStaffRole } = require('../utils/staffAccess');
const requireStaffMfa = require('./staffMfaAuth');

function verifyOperatorAuthority(req, res, next) {
  const role = getStaffRole(req.user?.email);
  if (role !== 'developer') {
    return res.status(403).json({ error: 'Developer access is required for this operation.' });
  }

  return requireStaffMfa(req, res, () => {
    req.operator = req.user;
    return next();
  });
}

module.exports = { verifyOperatorAuthority };
