const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const BIN_NAME = process.platform === 'win32' ? 'outpost-security-core.exe' : 'outpost-security-core';
const RUST_BIN_PATH = path.resolve(__dirname, '../../rust-security-core/target/release', BIN_NAME);

function hasRustBinary() {
  return fs.existsSync(RUST_BIN_PATH);
}

function callRustCore(payload) {
  const res = spawnSync(RUST_BIN_PATH, [], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    timeout: 3000,
    windowsHide: true,
  });

  if (res.error || res.status !== 0) {
    throw new Error(res.stderr || res.error?.message || 'Rust security core failed');
  }
  const parsed = JSON.parse((res.stdout || '').trim());
  if (!parsed.ok) {
    throw new Error(parsed.error || 'Rust security core returned error');
  }
  return parsed;
}

/**
 * Encrypts plaintext with AES-256-GCM + AAD.
 * Uses compiled Rust binary when available, with Node.js native crypto fallback.
 */
function encryptAead(keyHex, plaintext, aad = '') {
  if (hasRustBinary()) {
    return callRustCore({ op: 'encrypt', key_hex: keyHex, plaintext, aad }).result;
  }

  const key = Buffer.from(keyHex, 'hex');
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
  if (aad) cipher.setAAD(Buffer.from(aad, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${nonce.toString('hex')}:${Buffer.concat([encrypted, tag]).toString('hex')}`;
}

/**
 * Decrypts AES-256-GCM token + verifies AAD.
 */
function decryptAead(keyHex, token, aad = '') {
  if (hasRustBinary()) {
    return callRustCore({ op: 'decrypt', key_hex: keyHex, token, aad }).result;
  }

  const [nonceHex, ctHex] = token.split(':');
  const key = Buffer.from(keyHex, 'hex');
  const nonce = Buffer.from(nonceHex, 'hex');
  const raw = Buffer.from(ctHex, 'hex');
  const tag = raw.subarray(raw.length - 16);
  const ciphertext = raw.subarray(0, raw.length - 16);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce);
  if (aad) decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

/**
 * Constant-time HMAC-SHA256 verification.
 */
function hmacVerify(keyHex, message, signatureHex) {
  if (hasRustBinary()) {
    return callRustCore({ op: 'hmac-verify', key_hex: keyHex, message, signature_hex: signatureHex }).valid;
  }

  const expected = Buffer.from(signatureHex, 'hex');
  const actual = crypto.createHmac('sha256', Buffer.from(keyHex, 'hex')).update(message).digest();
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

module.exports = {
  hasRustBinary,
  encryptAead,
  decryptAead,
  hmacVerify,
};
