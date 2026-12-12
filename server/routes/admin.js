const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const Campsite = require('../models/Campsite');
const Message = require('../models/Message');
const requireAuth = require('../middleware/verifiedSupabaseAuth');
const requireAdmin = require('../middleware/adminAuth');
const { verifyTurnstileToken } = require('../utils/captcha');
const { getStaffRole } = require('../utils/staffAccess');
const StaffMfa = require('../models/StaffMfa');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const crypto = require('crypto');
const { encryptSecret, decryptSecret, signStaffMfaToken, isStaffMfaConfigured } = require('../utils/staffMfa');

const staffCaptchaLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false });
const staffMfaLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 8, standardHeaders: true, legacyHeaders: false });

router.post('/verify-captcha', staffCaptchaLimiter, async (req, res) => {
  const verified = await verifyTurnstileToken(req.body?.turnstileToken, 'staff_login', req.get('origin'));
  if (!verified) return res.status(403).json({ error: 'Security verification failed. Please try again.' });
  return res.json({ verified: true });
});

// These pre-MFA routes require a verified Supabase session and a server-side
// staff allowlist match. No dashboard data is exposed until requireAdmin below.
router.use(requireAuth);

router.get('/access', (req, res) => {
  res.set('Cache-Control', 'no-store');
  const role = getStaffRole(req.user?.email);
  if (!role) {
    console.warn('[Staff auth] Sign-in denied: authenticated account is not on the staff allowlist.');
    return res.status(403).json({ error: 'This account is not authorized for staff tools.' });
  }
  StaffMfa.findOne({ email: req.user.email.toLowerCase() }).select('+encryptedTotpSecret').lean()
    .then((record) => res.json({ role, mfaEnabled: Boolean(record?.encryptedTotpSecret && record?.enabledAt) }))
    .catch((error) => {
      console.error('[Staff auth] MFA status lookup failed:', error.name || 'DatabaseError');
      res.status(503).json({ error: 'Staff security is temporarily unavailable.' });
    });
});

router.post('/mfa/setup', staffMfaLimiter, async (req, res) => {
  try {
    const email = String(req.user?.email || '').trim().toLowerCase();
    if (!getStaffRole(email)) return res.status(403).json({ error: 'Staff access is not authorized.' });
    if (!isStaffMfaConfigured()) {
      return res.status(503).json({
        code: 'STAFF_MFA_CONFIG_MISSING',
        error: 'Staff authenticator setup needs a strong JWT_SECRET configured on the Render API service.',
      });
    }
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        code: 'STAFF_MFA_DATABASE_UNAVAILABLE',
        error: 'Staff authenticator storage is temporarily unavailable. Please retry shortly.',
      });
    }
    const existing = await StaffMfa.findOne({ email }).select('+encryptedTotpSecret +pendingEncryptedTotpSecret');
    if (existing?.encryptedTotpSecret && existing.enabledAt) return res.status(409).json({ error: 'Authenticator verification is already enabled.', mfaEnabled: true });

    const secret = speakeasy.generateSecret({ name: `OUTPOST Staff (${email})`, issuer: 'OUTPOST', length: 20 });
    const pendingSecret = encryptSecret(secret.base32);
    await StaffMfa.findOneAndUpdate(
      { email },
      { $set: { pendingEncryptedTotpSecret: pendingSecret }, $setOnInsert: { email } },
      { upsert: true, new: true, runValidators: true }
    );
    const qrCode = await QRCode.toDataURL(secret.otpauth_url, { errorCorrectionLevel: 'M', margin: 2, width: 220 });
    res.set('Cache-Control', 'no-store');
    return res.json({ qrCode, manualEntryKey: secret.base32 });
  } catch (error) {
    console.error('[Staff MFA] Enrollment setup failed:', error.name || 'Error', error.code || 'NO_ERROR_CODE');
    return res.status(503).json({
      code: 'STAFF_MFA_SETUP_FAILED',
      error: 'Authenticator setup failed on the server. Please retry; if it continues, check the Render API logs for [Staff MFA].',
    });
  }
});

router.post('/mfa/enroll', staffMfaLimiter, async (req, res) => {
  try {
    const email = String(req.user?.email || '').trim().toLowerCase();
    const role = getStaffRole(email);
    const code = String(req.body?.code || '').replace(/\s/g, '');
    if (!role) return res.status(403).json({ error: 'Staff access is not authorized.' });
    if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter the six-digit code from your authenticator app.' });

    const record = await StaffMfa.findOne({ email }).select('+pendingEncryptedTotpSecret +encryptedTotpSecret');
    if (!record?.pendingEncryptedTotpSecret) return res.status(409).json({ error: 'Start authenticator setup again.' });
    const secret = decryptSecret(record.pendingEncryptedTotpSecret);
    const delta = speakeasy.totp.verifyDelta({ secret, encoding: 'base32', token: code, window: 1 });
    if (delta === undefined) {
      return res.status(401).json({ error: 'Code did not match. Check your authenticator and retry.' });
    }
    const usedTotpStep = Math.floor(Date.now() / 30_000) + delta;

    const recoveryCodes = Array.from({ length: 10 }, () => {
      const bytes = crypto.randomBytes(8).toString('hex').toUpperCase();
      return `${bytes.slice(0, 4)}-${bytes.slice(4, 8)}-${bytes.slice(8, 12)}-${bytes.slice(12)}`;
    });
    const saved = await StaffMfa.updateOne(
      { _id: record._id, pendingEncryptedTotpSecret: record.pendingEncryptedTotpSecret, enabledAt: null, $or: [{ lastTotpStep: { $lt: usedTotpStep } }, { lastTotpStep: { $exists: false } }] },
      {
        $set: {
          encryptedTotpSecret: record.pendingEncryptedTotpSecret,
          pendingEncryptedTotpSecret: null,
          enabledAt: new Date(),
          lastTotpStep: usedTotpStep,
          recoveryCodeHashes: recoveryCodes.map((value) => crypto.createHash('sha256').update(value).digest('hex')),
        },
      }
    );
    if (!saved.modifiedCount) return res.status(409).json({ error: 'Authenticator setup changed. Start setup again.' });
    res.set('Cache-Control', 'no-store');
    return res.json({ staffMfaToken: signStaffMfaToken(req.user, role), recoveryCodes });
  } catch (error) {
    console.error('[Staff MFA] Enrollment verification failed:', error.message);
    return res.status(503).json({ error: 'Authenticator verification is temporarily unavailable.' });
  }
});

router.post('/mfa/verify', staffMfaLimiter, async (req, res) => {
  try {
    const email = String(req.user?.email || '').trim().toLowerCase();
    const role = getStaffRole(email);
    const code = String(req.body?.code || '').trim().toUpperCase().replace(/\s/g, '');
    if (!role) return res.status(403).json({ error: 'Staff access is not authorized.' });
    const record = await StaffMfa.findOne({ email }).select('+encryptedTotpSecret +recoveryCodeHashes +lastTotpStep');
    if (!record?.encryptedTotpSecret || !record.enabledAt) return res.status(409).json({ error: 'Authenticator setup is required before staff access.' });

    let verified = false;
    if (/^\d{6}$/.test(code)) {
      const delta = speakeasy.totp.verifyDelta({ secret: decryptSecret(record.encryptedTotpSecret), encoding: 'base32', token: code, window: 1 });
      if (delta !== undefined) {
        const usedTotpStep = Math.floor(Date.now() / 30_000) + delta;
        const consumed = await StaffMfa.updateOne({ _id: record._id, $or: [{ lastTotpStep: { $lt: usedTotpStep } }, { lastTotpStep: { $exists: false } }] }, { $set: { lastTotpStep: usedTotpStep } });
        verified = consumed.modifiedCount === 1;
      }
    } else {
      const hash = crypto.createHash('sha256').update(code).digest('hex');
      const matchingHash = (record.recoveryCodeHashes || []).find((candidate) => candidate.length === hash.length && crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(hash)));
      if (matchingHash) {
        const consumed = await StaffMfa.updateOne({ _id: record._id, recoveryCodeHashes: matchingHash }, { $pull: { recoveryCodeHashes: matchingHash } });
        verified = consumed.modifiedCount === 1;
      }
    }
    if (!verified) return res.status(401).json({ error: 'Code is incorrect or expired. Please try again.' });
    res.set('Cache-Control', 'no-store');
    return res.json({ staffMfaToken: signStaffMfaToken(req.user, role) });
  } catch (error) {
    console.error('[Staff MFA] Code verification failed:', error.message);
    return res.status(503).json({ error: 'Authenticator verification is temporarily unavailable.' });
  }
});

// Every dashboard/admin data route requires the short-lived MFA assertion.
router.use(requireAdmin);

router.get('/mfa/session', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ valid: true, role: req.staffRole });
});

// ========================
// USER MANAGEMENT
// ========================

// GET all users (with basic stats)
router.get('/users', async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// PUT ban/unban user
router.put('/users/:id/ban', async (req, res) => {
  try {
    const { isGloballyRestricted } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { isGloballyRestricted }, { new: true });
    res.json({ message: `User ${isGloballyRestricted ? 'banned' : 'unbanned'} successfully`, user });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update user status' });
  }
});

// DELETE a user
router.delete('/users/:id', async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// ========================
// CAMPSITE MANAGEMENT
// ========================

// GET all campsites (bypassing normal filters)
router.get('/campsites', async (req, res) => {
  try {
    const campsites = await Campsite.find().sort({ createdAt: -1 });
    res.json(campsites);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch campsites' });
  }
});

// DELETE a campsite
router.delete('/campsites/:id', async (req, res) => {
  try {
    await Campsite.findByIdAndDelete(req.params.id);
    res.json({ message: 'Campsite deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete campsite' });
  }
});

// ========================
// GLOBAL CHAT LOGS
// ========================

// GET last 100 messages across all rooms
router.get('/messages', async (req, res) => {
  try {
    const messages = await Message.find().sort({ timestamp: -1 }).limit(100);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// DELETE a message
router.delete('/messages/:id', async (req, res) => {
  try {
    await Message.findByIdAndDelete(req.params.id);
    res.json({ message: 'Message deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete message' });
  }
});

module.exports = router;
