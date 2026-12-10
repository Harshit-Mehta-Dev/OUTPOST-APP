use outpost_security_core::{
    decrypt_aead, encrypt_aead, hmac_sign, hmac_verify, sanitize_payload, SecretKey,
};
use serde::{Deserialize, Serialize};
use std::io::{self, Read};

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "kebab-case")]
enum Request {
    Encrypt {
        key_hex: String,
        plaintext: String,
        #[serde(default)]
        aad: String,
    },
    Decrypt {
        key_hex: String,
        token: String,
        #[serde(default)]
        aad: String,
    },
    HmacSign {
        key_hex: String,
        message: String,
    },
    HmacVerify {
        key_hex: String,
        message: String,
        signature_hex: String,
    },
    Sanitize {
        input: String,
    },
}

#[derive(Serialize)]
struct Response {
    ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    result: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    valid: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
}

fn handle(req: Request) -> Response {
    match req {
        Request::Encrypt { key_hex, plaintext, aad } => match SecretKey::from_hex(&key_hex) {
            Ok(key) => match encrypt_aead(&key, plaintext.as_bytes(), aad.as_bytes()) {
                Ok(token) => Response { ok: true, result: Some(token), valid: None, error: None },
                Err(e) => Response { ok: false, result: None, valid: None, error: Some(e) },
            },
            Err(e) => Response { ok: false, result: None, valid: None, error: Some(e) },
        },
        Request::Decrypt { key_hex, token, aad } => match SecretKey::from_hex(&key_hex) {
            Ok(key) => match decrypt_aead(&key, &token, aad.as_bytes()) {
                Ok(bytes) => Response {
                    ok: true,
                    result: Some(String::from_utf8_lossy(&bytes).into_owned()),
                    valid: None,
                    error: None,
                },
                Err(e) => Response { ok: false, result: None, valid: None, error: Some(e) },
            },
            Err(e) => Response { ok: false, result: None, valid: None, error: Some(e) },
        },
        Request::HmacSign { key_hex, message } => match SecretKey::from_hex(&key_hex) {
            Ok(key) => match hmac_sign(&key, message.as_bytes()) {
                Ok(sig) => Response { ok: true, result: Some(sig), valid: None, error: None },
                Err(e) => Response { ok: false, result: None, valid: None, error: Some(e) },
            },
            Err(e) => Response { ok: false, result: None, valid: None, error: Some(e) },
        },
        Request::HmacVerify { key_hex, message, signature_hex } => {
            match SecretKey::from_hex(&key_hex) {
                Ok(key) => match hmac_verify(&key, message.as_bytes(), &signature_hex) {
                    Ok(valid) => Response { ok: true, result: None, valid: Some(valid), error: None },
                    Err(e) => Response { ok: false, result: None, valid: None, error: Some(e) },
                },
                Err(e) => Response { ok: false, result: None, valid: None, error: Some(e) },
            }
        }
        Request::Sanitize { input } => Response {
            ok: true,
            result: Some(sanitize_payload(&input)),
            valid: None,
            error: None,
        },
    }
}

fn main() {
    let mut buf = String::new();
    if let Err(e) = io::stdin().read_to_string(&mut buf) {
        let resp = Response { ok: false, result: None, valid: None, error: Some(e.to_string()) };
        println!("{}", serde_json::to_string(&resp).unwrap());
        std::process::exit(1);
    }

    let resp = match serde_json::from_str::<Request>(&buf) {
        Ok(req) => handle(req),
        Err(e) => Response { ok: false, result: None, valid: None, error: Some(format!("Invalid JSON: {e}")) },
    };

    println!("{}", serde_json::to_string(&resp).unwrap());
}
