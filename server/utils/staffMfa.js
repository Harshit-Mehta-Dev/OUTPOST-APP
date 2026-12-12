const crypto = require('crypto');
const jwt = require('jsonwebtoken');

function getKey(purpose) {
  const secret = process.env.JWT_SECRET;
  if (!isStaffMfaConfigured()) {
    throw new Error('Staff security is not configured.');
  }
  return crypto.createHmac('sha256', secret).update(`outpost:${purpose}:v1`).digest();
}

function isStaffMfaConfigured() {
  const secret = process.env.JWT_SECRET;
  return typeof secret === 'string'
    && Buffer.byteLength(secret, 'utf8') >= 32
    && secret !== 'your_fallback_super_secure_sha256_string_here';
}

function encryptSecret(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey('staff-totp-encryption'), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join('.');
}

function decryptSecret(value) {
  const [ivValue, tagValue, encryptedValue, ...extra] = String(value || '').split('.');
  if (!ivValue || !tagValue || !encryptedValue || extra.length) throw new Error('Invalid encrypted staff secret.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey('staff-totp-encryption'), Buffer.from(ivValue, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagValue, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(encryptedValue, 'base64url')), decipher.final()]).toString('utf8');
}

function signStaffMfaToken(user, role) {
  const email = String(user?.email || '').trim().toLowerCase();
  if (!email || !['admin', 'developer'].includes(role)) throw new Error('Invalid staff identity.');
  return jwt.sign({ role, aud: 'outpost-staff-mfa' }, getKey('staff-mfa-token'), {
    subject: email,
    expiresIn: '12h',
    issuer: 'outpost',
  });
}

function verifyStaffMfaToken(token, email, role) {
  const payload = jwt.verify(token, getKey('staff-mfa-token'), { audience: 'outpost-staff-mfa', issuer: 'outpost' });
  return payload.sub === String(email || '').trim().toLowerCase() && payload.role === role;
}

module.exports = { encryptSecret, decryptSecret, signStaffMfaToken, verifyStaffMfaToken, isStaffMfaConfigured };
