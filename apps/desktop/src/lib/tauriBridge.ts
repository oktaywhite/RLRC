import {
  HwidFingerprintPayloadSchema,
  type HwidFingerprintPayload,
} from "@rlrc/shared-types";

interface TauriInternals {
  invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: TauriInternals;
  }
}

export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.__TAURI_INTERNALS__?.invoke === "function"
  );
}

async function invokeTauri<T>(
  cmd: string,
  args?: Record<string, unknown>
): Promise<T> {
  const invoke = window.__TAURI_INTERNALS__?.invoke;
  if (!invoke) {
    throw new Error("Tauri native runtime is not available");
  }
  return invoke<T>(cmd, args);
}

/**
 * Fetches locally SHA-256 hashed 5-component HWID/TPM snapshot from Rust.
 * Returns null in browser preview mode (never fabricates fake hardware hashes).
 */
export async function getDeviceHwidHashes(): Promise<HwidFingerprintPayload | null> {
  if (!isTauriRuntime()) {
    return null;
  }
  const raw = await invokeTauri<unknown>("get_device_hwid_hashes");
  return HwidFingerprintPayloadSchema.parse(raw);
}

/**
 * Persists rotating refresh token in Windows Credential Manager via Rust `keyring`.
 */
export async function saveRefreshTokenKeyring(token: string): Promise<boolean> {
  if (!isTauriRuntime()) {
    return false;
  }
  await invokeTauri<void>("save_refresh_token", { token });
  return true;
}

/**
 * Loads persisted refresh token from Windows Credential Manager on desktop launch.
 */
export async function loadRefreshTokenKeyring(): Promise<string | null> {
  if (!isTauriRuntime()) {
    return null;
  }
  return invokeTauri<string | null>("load_refresh_token");
}

/**
 * Removes persisted refresh token from Windows Credential Manager on logout/revocation.
 */
export async function clearRefreshTokenKeyring(): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  await invokeTauri<void>("clear_refresh_token");
}

/**
 * Triggers native Windows taskbar flash / user attention when a match is found
 * (100% EAC-safe standard OS window API, zero game memory access).
 */
export async function requestMatchAttention(critical = true): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  await invokeTauri<void>("request_match_attention", { critical }).catch(
    () => undefined
  );
}
