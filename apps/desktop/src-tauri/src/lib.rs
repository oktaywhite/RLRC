pub mod replay_paths;

use serde::Serialize;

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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_client_runtime_info])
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
