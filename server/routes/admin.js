const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const Campsite = require('../models/Campsite');
const Message = require('../models/Message');
const requireAuth = require('../middleware/verifiedSupabaseAuth');
const requireAdmin = require('../middleware/adminAuth');
const { verifyTurnstileToken } = require('../utils/captcha');
const { getStaffRole } = require('../utils/staffAccess');

const staffCaptchaLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false });

router.post('/verify-captcha', staffCaptchaLimiter, async (req, res) => {
  const verified = await verifyTurnstileToken(req.body?.turnstileToken, 'staff_login', req.get('origin'));
  if (!verified) return res.status(403).json({ error: 'Security verification failed. Please try again.' });
  return res.json({ verified: true });
});

// All routes in this file require Auth + Admin privileges
router.use(requireAuth);
router.use(requireAdmin);

router.get('/access', requireAuth, (req, res) => {
  res.set('Cache-Control', 'no-store');
  const role = getStaffRole(req.user?.email);
  if (!role) return res.status(403).json({ error: 'This account is not on the server staff allowlist.' });
  res.json({ role });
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
