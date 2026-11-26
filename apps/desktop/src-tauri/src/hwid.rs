//! EAC-safe, read-only 5-component Windows HWID/TPM fingerprint collector.
//!
//! Security & Privacy Guarantees (`GEMINI.md` §3.1 & §3.3):
//! - ZERO access to any game process or game memory (read-only OS registry & CIM hardware queries).
//! - Every hardware identifier is normalized and SHA-256 hashed locally with a domain-separated
//!   prefix BEFORE leaving this module. Raw hardware serials never cross IPC or touch the API/DB.

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

pub const HWID_COLLECTOR_VERSION: &str = "v1";
const CLIENT_DOMAIN_PREFIX: &str = "rlrc-client-hwid-v1";

/// Raw hardware signals kept strictly private inside this module.
#[derive(Debug, Clone)]
pub(crate) struct RawHardwareSignals {
    pub motherboard: String,
    pub disk: String,
    pub cpu: String,
    pub machine_guid: String,
    pub tpm: Option<String>,
}

/// Safe, privacy-preserving HWID payload returned over Tauri IPC.
/// Contains ONLY 64-character lowercase SHA-256 hex digests — zero raw hardware serials.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct HwidSnapshot {
    pub motherboard_hash: String,
    pub disk_hash: String,
    pub cpu_hash: String,
    pub machine_guid_hash: String,
    pub tpm_hash: Option<String>,
    pub hwid_composite_hash: String,
    pub tpm_available: bool,
    pub collector_version: String,
}

fn normalize_signal(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    let lowered = trimmed.to_ascii_lowercase();
    let generic_placeholders = [
        "default string",
        "to be filled by o.e.m.",
        "none",
        "not specified",
        "unknown",
        "system serial number",
        "00000000-0000-0000-0000-000000000000",
    ];
    if generic_placeholders.contains(&lowered.as_str()) {
        return None;
    }
    Some(lowered)
}

fn hash_component(component_name: &str, normalized_value: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(CLIENT_DOMAIN_PREFIX.as_bytes());
    hasher.update(b":");
    hasher.update(component_name.as_bytes());
    hasher.update(b":");
    hasher.update(normalized_value.as_bytes());
    hex::encode(hasher.finalize())
}

pub(crate) fn build_hwid_snapshot_from_raw(raw: &RawHardwareSignals) -> HwidSnapshot {
    let mb_norm = normalize_signal(&raw.motherboard)
        .unwrap_or_else(|| "fallback-motherboard-unavailable".to_string());
    let disk_norm =
        normalize_signal(&raw.disk).unwrap_or_else(|| "fallback-disk-unavailable".to_string());
    let cpu_norm =
        normalize_signal(&raw.cpu).unwrap_or_else(|| "fallback-cpu-unavailable".to_string());
    let guid_norm = normalize_signal(&raw.machine_guid)
        .unwrap_or_else(|| "fallback-machine-guid-unavailable".to_string());
    let tpm_norm = raw.tpm.as_deref().and_then(normalize_signal);

    let motherboard_hash = hash_component("motherboard", &mb_norm);
    let disk_hash = hash_component("disk", &disk_norm);
    let cpu_hash = hash_component("cpu", &cpu_norm);
    let machine_guid_hash = hash_component("machine_guid", &guid_norm);
    let tpm_hash = tpm_norm.as_deref().map(|v| hash_component("tpm", v));

    let composite_input = format!(
        "{}|{}|{}|{}|{}",
        motherboard_hash,
        disk_hash,
        cpu_hash,
        machine_guid_hash,
        tpm_hash.as_deref().unwrap_or("none")
    );
    let hwid_composite_hash = hash_component("composite", &composite_input);

    HwidSnapshot {
        motherboard_hash,
        disk_hash,
        cpu_hash,
        machine_guid_hash,
        tpm_available: tpm_hash.is_some(),
        tpm_hash,
        hwid_composite_hash,
        collector_version: HWID_COLLECTOR_VERSION.to_string(),
    }
}

#[cfg(target_os = "windows")]
mod windows_collector {
    use super::{normalize_signal, RawHardwareSignals};
    use serde::Deserialize;
    use std::os::windows::process::CommandExt;
    use std::process::Command;
    use winreg::enums::HKEY_LOCAL_MACHINE;
    use winreg::RegKey;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    #[derive(Debug, Default, Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct CimHardwareProbe {
        board_serial: Option<String>,
        disk_serial: Option<String>,
        cpu_id: Option<String>,
        tpm_spec: Option<String>,
    }

    fn read_reg_string(hklm: &RegKey, subkey: &str, value_name: &str) -> Option<String> {
        let key = hklm.open_subkey(subkey).ok()?;
        let val: String = key.get_value(value_name).ok()?;
        let trimmed = val.trim();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed.to_string())
        }
    }

    fn query_cim_hardware_hidden() -> CimHardwareProbe {
        let ps_script = concat!(
            "$ErrorActionPreference='SilentlyContinue';",
            "$b=(Get-CimInstance Win32_BaseBoard | Select-Object -First 1).SerialNumber;",
            "$d=(Get-CimInstance Win32_DiskDrive | Sort-Object Index | Select-Object -First 1).SerialNumber;",
            "$c=(Get-CimInstance Win32_Processor | Select-Object -First 1).ProcessorId;",
            "$t=$null;",
            "try { $tpm=Get-CimInstance -Namespace root\\cimv2\\security\\microsofttpm -ClassName Win32_Tpm | Select-Object -First 1; ",
            "if ($tpm) { $t=\"$($tpm.ManufacturerId)|$($tpm.ManufacturerVersion)|$($tpm.SpecVersion)\" } } catch {};",
            "[PSCustomObject]@{boardSerial=$b;diskSerial=$d;cpuId=$c;tpmSpec=$t} | ConvertTo-Json -Compress"
        );

        let output = Command::new("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-Command", ps_script])
            .creation_flags(CREATE_NO_WINDOW)
            .output();

        let Ok(out) = output else {
            return CimHardwareProbe::default();
        };

        if !out.status.success() {
            return CimHardwareProbe::default();
        }

        let stdout = String::from_utf8_lossy(&out.stdout);
        serde_json::from_str::<CimHardwareProbe>(stdout.trim()).unwrap_or_default()
    }

    pub(crate) fn collect_raw_signals() -> RawHardwareSignals {
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        let cim = query_cim_hardware_hidden();

        let machine_guid =
            read_reg_string(&hklm, r"SOFTWARE\Microsoft\Cryptography", "MachineGuid")
                .unwrap_or_default();

        let bios_parts: Vec<String> = [
            read_reg_string(
                &hklm,
                r"HARDWARE\DESCRIPTION\System\BIOS",
                "BaseBoardManufacturer",
            ),
            read_reg_string(
                &hklm,
                r"HARDWARE\DESCRIPTION\System\BIOS",
                "BaseBoardProduct",
            ),
            read_reg_string(
                &hklm,
                r"HARDWARE\DESCRIPTION\System\BIOS",
                "BIOSReleaseDate",
            ),
        ]
        .into_iter()
        .flatten()
        .collect();

        let motherboard = cim
            .board_serial
            .as_deref()
            .and_then(normalize_signal)
            .map(|serial| format!("{serial}|{}", bios_parts.join("|")))
            .unwrap_or_else(|| bios_parts.join("|"));

        let disk = cim
            .disk_serial
            .as_deref()
            .and_then(normalize_signal)
            .or_else(|| read_reg_string(&hklm, r"SYSTEM\CurrentControlSet\Services\disk\Enum", "0"))
            .unwrap_or_default();

        let cpu_reg_parts: Vec<String> = [
            read_reg_string(
                &hklm,
                r"HARDWARE\DESCRIPTION\System\CentralProcessor\0",
                "VendorIdentifier",
            ),
            read_reg_string(
                &hklm,
                r"HARDWARE\DESCRIPTION\System\CentralProcessor\0",
                "ProcessorNameString",
            ),
            read_reg_string(
                &hklm,
                r"HARDWARE\DESCRIPTION\System\CentralProcessor\0",
                "Identifier",
            ),
        ]
        .into_iter()
        .flatten()
        .collect();

        let cpu = match cim.cpu_id.as_deref().and_then(normalize_signal) {
            Some(proc_id) if !cpu_reg_parts.is_empty() => {
                format!("{proc_id}|{}", cpu_reg_parts.join("|"))
            }
            Some(proc_id) => proc_id,
            None => cpu_reg_parts.join("|"),
        };

        let tpm = cim
            .tpm_spec
            .as_deref()
            .and_then(normalize_signal)
            .or_else(|| {
                read_reg_string(
                    &hklm,
                    r"SYSTEM\CurrentControlSet\Services\TPM\WMI",
                    "WindowsAIKHash",
                )
            });

        RawHardwareSignals {
            motherboard,
            disk,
            cpu,
            machine_guid,
            tpm,
        }
    }
}

#[cfg(not(target_os = "windows"))]
mod fallback_collector {
    use super::RawHardwareSignals;

    pub(crate) fn collect_raw_signals() -> RawHardwareSignals {
        RawHardwareSignals {
            motherboard: "non-windows-unsupported".to_string(),
            disk: "non-windows-unsupported".to_string(),
            cpu: "non-windows-unsupported".to_string(),
            machine_guid: "non-windows-unsupported".to_string(),
            tpm: None,
        }
    }
}

/// Collects 5 hardware components and returns ONLY locally SHA-256 hashed digests.
pub fn collect_device_hwid_hashes() -> HwidSnapshot {
    #[cfg(target_os = "windows")]
    let raw = windows_collector::collect_raw_signals();

    #[cfg(not(target_os = "windows"))]
    let raw = fallback_collector::collect_raw_signals();

    build_hwid_snapshot_from_raw(&raw)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn is_sha256_hex(s: &str) -> bool {
        s.len() == 64
            && s.bytes()
                .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
    }

    #[test]
    fn hashes_all_components_deterministically_without_leaking_raw_serials() {
        let raw = RawHardwareSignals {
            motherboard: "MB-SN-99887766".to_string(),
            disk: "NVME-WD-BLACK-554433".to_string(),
            cpu: "BFEBFBFF000A0671|GenuineIntel".to_string(),
            machine_guid: "12345678-90ab-cdef-1234-567890abcdef".to_string(),
            tpm: Some("INTC|2.0|1.38".to_string()),
        };

        let snap_a = build_hwid_snapshot_from_raw(&raw);
        let snap_b = build_hwid_snapshot_from_raw(&raw);
        assert_eq!(snap_a, snap_b);

        assert!(is_sha256_hex(&snap_a.motherboard_hash));
        assert!(is_sha256_hex(&snap_a.disk_hash));
        assert!(is_sha256_hex(&snap_a.cpu_hash));
        assert!(is_sha256_hex(&snap_a.machine_guid_hash));
        assert!(is_sha256_hex(&snap_a.hwid_composite_hash));
        assert!(snap_a.tpm_available);
        assert!(is_sha256_hex(snap_a.tpm_hash.as_deref().unwrap()));

        // Raw serials must NEVER appear in serialized IPC JSON
        let serialized = serde_json::to_string(&snap_a).unwrap();
        assert!(!serialized.contains("MB-SN-99887766"));
        assert!(!serialized.contains("NVME-WD-BLACK-554433"));
        assert!(!serialized.contains("BFEBFBFF000A0671"));
        assert!(!serialized.contains("12345678-90ab"));
        assert!(!serialized.contains("INTC"));
    }

    #[test]
    fn domain_separates_identical_inputs_and_handles_missing_tpm() {
        let raw = RawHardwareSignals {
            motherboard: "SAME-VALUE".to_string(),
            disk: "SAME-VALUE".to_string(),
            cpu: "SAME-VALUE".to_string(),
            machine_guid: "SAME-VALUE".to_string(),
            tpm: Some("Default string".to_string()), // OEM placeholder -> treated as None
        };

        let snap = build_hwid_snapshot_from_raw(&raw);
        assert_ne!(snap.motherboard_hash, snap.disk_hash);
        assert_ne!(snap.disk_hash, snap.cpu_hash);
        assert_ne!(snap.cpu_hash, snap.machine_guid_hash);
        assert!(!snap.tpm_available);
        assert!(snap.tpm_hash.is_none());
    }

    #[test]
    fn composite_hash_changes_when_any_single_component_changes() {
        let base = RawHardwareSignals {
            motherboard: "MB-1".to_string(),
            disk: "DISK-1".to_string(),
            cpu: "CPU-1".to_string(),
            machine_guid: "GUID-1".to_string(),
            tpm: None,
        };
        let upgraded_disk = RawHardwareSignals {
            disk: "DISK-2-NEW-NVME".to_string(),
            ..base.clone()
        };

        let snap_base = build_hwid_snapshot_from_raw(&base);
        let snap_upgraded = build_hwid_snapshot_from_raw(&upgraded_disk);

        assert_eq!(snap_base.motherboard_hash, snap_upgraded.motherboard_hash);
        assert_ne!(snap_base.disk_hash, snap_upgraded.disk_hash);
        assert_ne!(
            snap_base.hwid_composite_hash,
            snap_upgraded.hwid_composite_hash
        );
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn collects_valid_sha256_hashes_on_windows_host() {
        let snap = collect_device_hwid_hashes();
        assert!(is_sha256_hex(&snap.motherboard_hash));
        assert!(is_sha256_hex(&snap.disk_hash));
        assert!(is_sha256_hex(&snap.cpu_hash));
        assert!(is_sha256_hex(&snap.machine_guid_hash));
        assert!(is_sha256_hex(&snap.hwid_composite_hash));
        if let Some(tpm) = snap.tpm_hash.as_deref() {
            assert!(is_sha256_hex(tpm));
        }
    }
}
