const mongoose = require('mongoose');

const StaffMfaSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  encryptedTotpSecret: { type: String, default: null, select: false },
  pendingEncryptedTotpSecret: { type: String, default: null, select: false },
  recoveryCodeHashes: { type: [String], default: [], select: false },
  lastTotpStep: { type: Number, default: -1, select: false },
  enabledAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.models.StaffMfa || mongoose.model('StaffMfa', StaffMfaSchema);
