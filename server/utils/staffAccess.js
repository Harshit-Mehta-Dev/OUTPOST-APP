const normalizeList = (value) => new Set(
  String(value || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
);

function getStaffRole(email) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail) return null;

  if (normalizeList(process.env.DEVELOPER_EMAILS).has(normalizedEmail)) return 'developer';
  if (normalizeList(process.env.ADMIN_EMAILS).has(normalizedEmail)) return 'admin';
  return null;
}

module.exports = { getStaffRole };
