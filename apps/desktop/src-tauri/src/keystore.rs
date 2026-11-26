//! OS-backed secure token storage via Windows Credential Manager (`keyring`).
//!
//! Keeps rotating 30-day refresh tokens out of localStorage / plaintext files.

use thiserror::Error;

pub const KEYRING_SERVICE: &str = "gg.rlrc.desktop";
pub const REFRESH_TOKEN_ACCOUNT: &str = "refresh_token";
const MIN_REFRESH_TOKEN_LEN: usize = 16;

#[derive(Debug, Error, PartialEq, Eq)]
pub enum KeystoreError {
    #[error("Refresh token is empty or too short")]
    InvalidToken,
    #[error("OS keyring error: {0}")]
    Backend(String),
}

pub trait TokenStore {
    fn set_token(&self, token: &str) -> Result<(), KeystoreError>;
    fn get_token(&self) -> Result<Option<String>, KeystoreError>;
    fn delete_token(&self) -> Result<(), KeystoreError>;
}

pub fn validate_refresh_token(token: &str) -> Result<&str, KeystoreError> {
    let trimmed = token.trim();
    if trimmed.len() < MIN_REFRESH_TOKEN_LEN {
        return Err(KeystoreError::InvalidToken);
    }
    Ok(trimmed)
}

#[cfg(target_os = "windows")]
pub struct WindowsCredentialStore;

#[cfg(target_os = "windows")]
impl WindowsCredentialStore {
    fn entry() -> Result<keyring::Entry, KeystoreError> {
        keyring::Entry::new(KEYRING_SERVICE, REFRESH_TOKEN_ACCOUNT)
            .map_err(|err| KeystoreError::Backend(err.to_string()))
    }
}

#[cfg(target_os = "windows")]
impl TokenStore for WindowsCredentialStore {
    fn set_token(&self, token: &str) -> Result<(), KeystoreError> {
        let valid = validate_refresh_token(token)?;
        let entry = Self::entry()?;
        entry
            .set_password(valid)
            .map_err(|err| KeystoreError::Backend(err.to_string()))
    }

    fn get_token(&self) -> Result<Option<String>, KeystoreError> {
        let entry = Self::entry()?;
        match entry.get_password() {
            Ok(secret) => Ok(Some(secret)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(err) => Err(KeystoreError::Backend(err.to_string())),
        }
    }

    fn delete_token(&self) -> Result<(), KeystoreError> {
        let entry = Self::entry()?;
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(err) => Err(KeystoreError::Backend(err.to_string())),
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub struct UnsupportedOsStore;

#[cfg(not(target_os = "windows"))]
impl TokenStore for UnsupportedOsStore {
    fn set_token(&self, _token: &str) -> Result<(), KeystoreError> {
        Err(KeystoreError::Backend(
            "Windows Credential Manager is only available on Windows".to_string(),
        ))
    }

    fn get_token(&self) -> Result<Option<String>, KeystoreError> {
        Ok(None)
    }

    fn delete_token(&self) -> Result<(), KeystoreError> {
        Ok(())
    }
}

pub fn save_refresh_token_os(token: &str) -> Result<(), KeystoreError> {
    #[cfg(target_os = "windows")]
    let store = WindowsCredentialStore;
    #[cfg(not(target_os = "windows"))]
    let store = UnsupportedOsStore;

    store.set_token(token)
}

pub fn load_refresh_token_os() -> Result<Option<String>, KeystoreError> {
    #[cfg(target_os = "windows")]
    let store = WindowsCredentialStore;
    #[cfg(not(target_os = "windows"))]
    let store = UnsupportedOsStore;

    store.get_token()
}

pub fn clear_refresh_token_os() -> Result<(), KeystoreError> {
    #[cfg(target_os = "windows")]
    let store = WindowsCredentialStore;
    #[cfg(not(target_os = "windows"))]
    let store = UnsupportedOsStore;

    store.delete_token()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;

    struct InMemoryTokenStore {
        value: RefCell<Option<String>>,
    }

    impl InMemoryTokenStore {
        fn new() -> Self {
            Self {
                value: RefCell::new(None),
            }
        }
    }

    impl TokenStore for InMemoryTokenStore {
        fn set_token(&self, token: &str) -> Result<(), KeystoreError> {
            let valid = validate_refresh_token(token)?;
            *self.value.borrow_mut() = Some(valid.to_string());
            Ok(())
        }

        fn get_token(&self) -> Result<Option<String>, KeystoreError> {
            Ok(self.value.borrow().clone())
        }

        fn delete_token(&self) -> Result<(), KeystoreError> {
            *self.value.borrow_mut() = None;
            Ok(())
        }
    }

    #[test]
    fn rejects_empty_or_short_tokens() {
        assert_eq!(validate_refresh_token(""), Err(KeystoreError::InvalidToken));
        assert_eq!(
            validate_refresh_token("short-token"),
            Err(KeystoreError::InvalidToken)
        );
        assert!(validate_refresh_token("valid-opaque-refresh-token-123456").is_ok());
    }

    #[test]
    fn saves_loads_and_clears_refresh_token_cleanly() {
        let store = InMemoryTokenStore::new();
        assert_eq!(store.get_token().unwrap(), None);

        store
            .set_token("rt_opaque_token_abcdefghijklmnopqrstuvwxyz")
            .unwrap();
        assert_eq!(
            store.get_token().unwrap().as_deref(),
            Some("rt_opaque_token_abcdefghijklmnopqrstuvwxyz")
        );

        store.delete_token().unwrap();
        assert_eq!(store.get_token().unwrap(), None);
    }
}
