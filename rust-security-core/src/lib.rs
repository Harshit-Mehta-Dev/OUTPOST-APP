use aes_gcm::{
    aead::{Aead, KeyInit, Payload},
    Aes256Gcm, Nonce,
};
use hmac::{Hmac, Mac};
use rand::RngCore;
use sha2::Sha256;
use subtle::ConstantTimeEq;
use zeroize::Zeroize;

type HmacSha256 = Hmac<Sha256>;

/// Memory-safe 256-bit key wrapper that zeroes itself on drop.
#[derive(Zeroize)]
#[zeroize(drop)]
pub struct SecretKey([u8; 32]);

impl SecretKey {
    pub fn from_hex(hex_key: &str) -> Result<Self, String> {
        let bytes = hex::decode(hex_key.trim()).map_err(|e| format!("Invalid hex key: {e}"))?;
        if bytes.len() != 32 {
            return Err(format!("Expected 32-byte (256-bit) key, got {} bytes", bytes.len()));
        }
        let mut arr = [0u8; 32];
        arr.copy_from_slice(&bytes);
        Ok(Self(arr))
    }

    pub fn as_bytes(&self) -> &[u8; 32] {
        &self.0
    }
}

/// Encrypts `plaintext` with AES-256-GCM using a fresh 96-bit CSPRNG nonce and optional AAD.
/// Returns `nonce_hex:ciphertext_hex`.
pub fn encrypt_aead(key: &SecretKey, plaintext: &[u8], aad: &[u8]) -> Result<String, String> {
    let cipher = Aes256Gcm::new_from_slice(key.as_bytes())
        .map_err(|e| format!("Cipher init failed: {e}"))?;

    let mut nonce_bytes = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::from_slice(&nonce_bytes);

    let ciphertext = cipher
        .encrypt(nonce, Payload { msg: plaintext, aad })
        .map_err(|_| "AEAD encryption failed".to_string())?;

    Ok(format!("{}:{}", hex::encode(nonce_bytes), hex::encode(ciphertext)))
}

/// Decrypts `nonce_hex:ciphertext_hex` with AES-256-GCM and verifies AAD integrity.
pub fn decrypt_aead(key: &SecretKey, token: &str, aad: &[u8]) -> Result<Vec<u8>, String> {
    let (nonce_hex, ct_hex) = token
        .split_once(':')
        .ok_or_else(|| "Malformed encrypted token (expected nonce:ciphertext)".to_string())?;

    let nonce_bytes = hex::decode(nonce_hex).map_err(|e| format!("Invalid nonce hex: {e}"))?;
    if nonce_bytes.len() != 12 {
        return Err("Invalid nonce length (expected 12 bytes)".to_string());
    }
    let ciphertext = hex::decode(ct_hex).map_err(|e| format!("Invalid ciphertext hex: {e}"))?;

    let cipher = Aes256Gcm::new_from_slice(key.as_bytes())
        .map_err(|e| format!("Cipher init failed: {e}"))?;
    let nonce = Nonce::from_slice(&nonce_bytes);

    cipher
        .decrypt(nonce, Payload { msg: &ciphertext, aad })
        .map_err(|_| "AEAD authentication failed (tampered or wrong key)".to_string())
}

/// Computes an HMAC-SHA256 hex tag for `message`.
pub fn hmac_sign(key: &SecretKey, message: &[u8]) -> Result<String, String> {
    let mut mac = <HmacSha256 as Mac>::new_from_slice(key.as_bytes())
        .map_err(|e| format!("HMAC init failed: {e}"))?;
    mac.update(message);
    Ok(hex::encode(mac.finalize().into_bytes()))
}

/// Verifies an HMAC-SHA256 hex tag in constant time to prevent timing side-channels.
pub fn hmac_verify(key: &SecretKey, message: &[u8], expected_hex: &str) -> Result<bool, String> {
    let expected_bytes = hex::decode(expected_hex.trim())
        .map_err(|e| format!("Invalid signature hex: {e}"))?;
    let mut mac = <HmacSha256 as Mac>::new_from_slice(key.as_bytes())
        .map_err(|e| format!("HMAC init failed: {e}"))?;
    mac.update(message);
    let actual_bytes = mac.finalize().into_bytes();

    if actual_bytes.len() != expected_bytes.len() {
        return Ok(false);
    }
    Ok(bool::from(actual_bytes.as_slice().ct_eq(expected_bytes.as_slice())))
}

/// Sanitizes untrusted text by stripping dangerous script/URI vectors.
pub fn sanitize_payload(input: &str) -> String {
    input
        .replace('\0', "")
        .replace("<script", "&lt;script")
        .replace("</script", "&lt;/script")
        .replace("javascript:", "")
        .replace("onerror=", "")
        .replace("onload=", "")
}

#[cfg(test)]
mod tests {
    use super::*;

    const TEST_KEY: &str = "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f";

    #[test]
    fn aead_roundtrip_and_tamper_rejection() {
        let key = SecretKey::from_hex(TEST_KEY).unwrap();
        let aad = b"outpost-channel-1";
        let msg = b"Encrypted tactical payload";

        let sealed = encrypt_aead(&key, msg, aad).unwrap();
        let opened = decrypt_aead(&key, &sealed, aad).unwrap();
        assert_eq!(opened, msg);

        // Wrong AAD must fail authentication
        assert!(decrypt_aead(&key, &sealed, b"wrong-aad").is_err());
    }

    #[test]
    fn hmac_constant_time_verify() {
        let key = SecretKey::from_hex(TEST_KEY).unwrap();
        let sig = hmac_sign(&key, b"scout-session").unwrap();
        assert!(hmac_verify(&key, b"scout-session", &sig).unwrap());
        assert!(!hmac_verify(&key, b"tampered-session", &sig).unwrap());
    }

    #[test]
    fn sanitizer_neutralizes_xss() {
        let clean = sanitize_payload("<script>alert(1)</script>javascript:void(0)");
        assert!(!clean.contains("<script"));
        assert!(!clean.contains("javascript:"));
    }
}
