pub mod hwid;
pub mod keystore;
pub mod replay_paths;

use hwid::{collect_device_hwid_hashes, HwidSnapshot};
use keystore::{clear_refresh_token_os, load_refresh_token_os, save_refresh_token_os};
use serde::Serialize;
use tauri::UserAttentionType;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClientRuntimeInfo {
    pub app_id: &'static str,
    pub version: &'static str,
    pub eac_safe_mode: bool,
    pub target_os: &'static str,
}

#[tauri::command]
fn get_client_runtime_info() -> ClientRuntimeInfo {
    ClientRuntimeInfo {
        app_id: "gg.rlrc.desktop",
        version: env!("CARGO_PKG_VERSION"),
        eac_safe_mode: true,
        target_os: std::env::consts::OS,
    }
}

#[tauri::command]
fn get_device_hwid_hashes() -> HwidSnapshot {
    collect_device_hwid_hashes()
}

#[tauri::command]
fn save_refresh_token(token: String) -> Result<(), String> {
    save_refresh_token_os(&token).map_err(|err| err.to_string())
}

#[tauri::command]
fn load_refresh_token() -> Result<Option<String>, String> {
    load_refresh_token_os().map_err(|err| err.to_string())
}

#[tauri::command]
fn clear_refresh_token() -> Result<(), String> {
    clear_refresh_token_os().map_err(|err| err.to_string())
}

#[tauri::command]
fn request_match_attention(window: tauri::WebviewWindow, critical: bool) -> Result<(), String> {
    let kind = if critical {
        UserAttentionType::Critical
    } else {
        UserAttentionType::Informational
    };
    window
        .request_user_attention(Some(kind))
        .map_err(|err| err.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_client_runtime_info,
            get_device_hwid_hashes,
            save_refresh_token,
            load_refresh_token,
            clear_refresh_token,
            request_match_attention
        ])
        .run(tauri::generate_context!())
        .expect("error while running RLRC desktop application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn runtime_info_declares_eac_safe_mode() {
        let info = get_client_runtime_info();
        assert_eq!(info.app_id, "gg.rlrc.desktop");
        assert!(info.eac_safe_mode);
    }
}
