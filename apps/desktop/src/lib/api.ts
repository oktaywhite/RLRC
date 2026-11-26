import type {
  AuthSessionResponse,
  AuthUserDto,
  HealthResponse,
  HwidFingerprintPayload,
  LoginRequest,
  RegisterRequest,
  SandboxOnboardRequest,
  SecurityStatusResponse,
} from "@rlrc/shared-types";

const API_BASE_URL =
  (import.meta.env["VITE_API_URL"] as string | undefined) ??
  "http://localhost:4000";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
  }
}

async function requestJson<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
  });

  const body = (await res.json().catch(() => ({}))) as {
    code?: string;
    message?: string;
  };

  if (!res.ok) {
    throw new ApiError(
      res.status,
      body.code ?? "REQUEST_FAILED",
      body.message ?? `Request failed (${res.status})`
    );
  }

  return body as T;
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/health");
}

export function sandboxOnboard(payload: SandboxOnboardRequest): Promise<{
  provider: "steam" | "epic";
  providerUid: string;
  displayName: string;
  requiresSms: boolean;
  onboardingToken: string;
}> {
  return requestJson("/api/v1/auth/dev/sandbox-onboard", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function registerAccount(
  payload: RegisterRequest
): Promise<AuthSessionResponse> {
  return requestJson("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginAccount(
  payload: LoginRequest
): Promise<AuthSessionResponse> {
  return requestJson("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function logoutSession(refreshToken: string): Promise<{ ok: boolean }> {
  return requestJson("/api/v1/auth/logout", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
}

export function refreshSession(
  refreshToken: string
): Promise<AuthSessionResponse> {
  return requestJson("/api/v1/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
}

export function sendSecurityHeartbeat(
  accessToken: string,
  hwid: HwidFingerprintPayload,
  deviceLabel?: string
): Promise<SecurityStatusResponse> {
  return requestJson("/api/v1/security/heartbeat", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ hwid, deviceLabel }),
  });
}

export function fetchSecurityStatus(
  accessToken: string
): Promise<SecurityStatusResponse> {
  return requestJson("/api/v1/security/status", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function fetchMe(accessToken: string): Promise<{ user: AuthUserDto }> {
  return requestJson("/api/v1/auth/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function linkSecondaryAccount(
  accessToken: string,
  onboardingToken: string
): Promise<{ user: AuthUserDto }> {
  return requestJson("/api/v1/auth/link-account", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ onboardingToken }),
  });
}
