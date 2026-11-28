import type {
  AdminBanUserRequest,
  AdminCreatedTestUserDto,
  AdminCreateTestUsersRequest,
  AdminOverviewResponse,
  AdminUpdateUserRequest,
  AdminUserSummaryDto,
  AuthSessionResponse,
  RegionCode,
} from "@rlrc/shared-types";

const API_BASE_URL =
  process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:4000";

export class AdminApiError extends Error {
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
  const hasBody = options?.body !== undefined;
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
      ...(options?.headers ?? {}),
    },
  });

  const body = (await res.json().catch(() => ({}))) as {
    code?: string;
    message?: string;
  };

  if (!res.ok) {
    throw new AdminApiError(
      res.status,
      body.code ?? "REQUEST_FAILED",
      body.message ?? `Request failed (${res.status})`
    );
  }

  return body as T;
}

function authHeader(accessToken: string): Record<string, string> {
  return { Authorization: `Bearer ${accessToken}` };
}

export function adminLogin(
  identifier: string,
  password: string
): Promise<AuthSessionResponse> {
  return requestJson("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ identifier, password }),
  });
}

export function adminDevBootstrap(): Promise<{
  accessToken: string;
  refreshToken: string;
  credentialsHint: { username: string; email: string; password: string };
  user: { id: string; username: string; email: string; role: string };
}> {
  return requestJson("/api/v1/admin/dev/bootstrap", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function fetchAdminOverview(
  accessToken: string
): Promise<AdminOverviewResponse> {
  return requestJson("/api/v1/admin/overview", {
    headers: authHeader(accessToken),
  });
}

export function fetchAdminUsers(
  accessToken: string,
  query: string
): Promise<{ users: AdminUserSummaryDto[] }> {
  const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
  return requestJson(`/api/v1/admin/users${qs}`, {
    headers: authHeader(accessToken),
  });
}

export function createAdminTestUsers(
  accessToken: string,
  payload: AdminCreateTestUsersRequest
): Promise<{ users: AdminCreatedTestUserDto[] }> {
  return requestJson("/api/v1/admin/dev/test-users", {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify(payload),
  });
}

export function banAdminUser(
  accessToken: string,
  userId: string,
  payload: AdminBanUserRequest
): Promise<{ ok: boolean }> {
  return requestJson(`/api/v1/admin/users/${userId}/ban`, {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify(payload),
  });
}

export function unbanAdminUser(
  accessToken: string,
  userId: string,
  reason: string
): Promise<{ ok: boolean }> {
  return requestJson(`/api/v1/admin/users/${userId}/unban`, {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({ reason }),
  });
}

export function updateAdminUser(
  accessToken: string,
  userId: string,
  payload: AdminUpdateUserRequest
): Promise<{ ok: boolean; userId: string }> {
  return requestJson(`/api/v1/admin/users/${userId}`, {
    method: "PATCH",
    headers: authHeader(accessToken),
    body: JSON.stringify(payload),
  });
}

export function deleteAdminUser(
  accessToken: string,
  userId: string,
  reason: string
): Promise<{ ok: boolean; deletedUserId: string }> {
  return requestJson(`/api/v1/admin/users/${userId}`, {
    method: "DELETE",
    headers: authHeader(accessToken),
    body: JSON.stringify({ reason }),
  });
}

export function toggleAdminRegion(
  accessToken: string,
  region: RegionCode,
  enabled: boolean,
  reason: string
): Promise<{ ok: boolean }> {
  return requestJson(`/api/v1/admin/regions/${region}`, {
    method: "PATCH",
    headers: authHeader(accessToken),
    body: JSON.stringify({ enabled, reason }),
  });
}

export function toggleAdminMaintenance(
  accessToken: string,
  enabled: boolean,
  reason: string
): Promise<{ ok: boolean; maintenanceMode: boolean }> {
  return requestJson("/api/v1/admin/maintenance", {
    method: "PATCH",
    headers: authHeader(accessToken),
    body: JSON.stringify({ enabled, reason }),
  });
}

export function cancelAdminMatch(
  accessToken: string,
  matchId: string,
  outcome: "CANCELLED" | "REMAKE",
  reason: string
): Promise<{ ok: boolean }> {
  return requestJson(`/api/v1/admin/matches/${matchId}/cancel`, {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({ outcome, reason }),
  });
}
