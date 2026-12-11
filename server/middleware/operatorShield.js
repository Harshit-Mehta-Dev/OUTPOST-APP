const { getStaffRole } = require('../utils/staffAccess');

function verifyOperatorAuthority(req, res, next) {
  const role = getStaffRole(req.user?.email);
  if (role !== 'developer') {
    return res.status(403).json({ error: 'Developer access is required for this operation.' });
  }

  req.operator = req.user;
  return next();
}

module.exports = { verifyOperatorAuthority };
