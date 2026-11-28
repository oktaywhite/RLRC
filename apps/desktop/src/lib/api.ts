import type {
  AuthSessionResponse,
  AuthUserDto,
  FriendListResponse,
  GameMode,
  HealthResponse,
  HwidFingerprintPayload,
  LobbyChatChannel,
  LobbyChatMessageDto,
  LoginRequest,
  MatchLobbyDto,
  PartyDto,
  PartyInviteDto,
  QueueCountsDto,
  QueueTicketDto,
  ReadyCheckStateDto,
  RegionCode,
  RegionStatusDto,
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
    throw new ApiError(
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
    headers: authHeader(accessToken),
    body: JSON.stringify({ hwid, deviceLabel }),
  });
}

export function fetchSecurityStatus(
  accessToken: string
): Promise<SecurityStatusResponse> {
  return requestJson("/api/v1/security/status", {
    headers: authHeader(accessToken),
  });
}

export function fetchMe(accessToken: string): Promise<{ user: AuthUserDto }> {
  return requestJson("/api/v1/auth/me", {
    headers: authHeader(accessToken),
  });
}

export function linkSecondaryAccount(
  accessToken: string,
  onboardingToken: string
): Promise<{ user: AuthUserDto }> {
  return requestJson("/api/v1/auth/link-account", {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({ onboardingToken }),
  });
}

// =============================================================================
// Phase 1.4: Regions, Real RTT Ping, Social, Party, Queue & Match Lobby
// =============================================================================

export async function measureRegionPing(
  region: RegionCode
): Promise<number | null> {
  const started = performance.now();
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/v1/regions/ping?region=${encodeURIComponent(region)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    await res.json();
    return Math.max(1, Math.round(performance.now() - started));
  } catch {
    return null;
  }
}

export function fetchRegions(): Promise<{ regions: RegionStatusDto[] }> {
  return requestJson("/api/v1/regions");
}

export function fetchQueueCounts(): Promise<{ counts: QueueCountsDto[] }> {
  return requestJson("/api/v1/queue/counts");
}

export function fetchFriends(
  accessToken: string
): Promise<FriendListResponse> {
  return requestJson("/api/v1/social/friends", {
    headers: authHeader(accessToken),
  });
}

export function sendFriendRequest(
  accessToken: string,
  username: string
): Promise<{ friendshipId: string; status: string; username: string }> {
  return requestJson("/api/v1/social/friends/request", {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({ username }),
  });
}

export function respondFriendRequest(
  accessToken: string,
  friendshipId: string,
  accept: boolean
): Promise<{ ok: boolean; status: string }> {
  return requestJson(`/api/v1/social/friends/${friendshipId}/respond`, {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({ accept }),
  });
}

export function removeFriend(
  accessToken: string,
  friendshipId: string
): Promise<{ ok: boolean }> {
  return requestJson(`/api/v1/social/friends/${friendshipId}`, {
    method: "DELETE",
    headers: authHeader(accessToken),
  });
}

export function createOrGetParty(
  accessToken: string,
  region: RegionCode,
  mode: GameMode
): Promise<{ party: PartyDto }> {
  return requestJson("/api/v1/party", {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({ region, mode }),
  });
}

export function updatePartySettings(
  accessToken: string,
  region: RegionCode,
  mode: GameMode
): Promise<{ party: PartyDto }> {
  return requestJson("/api/v1/party/settings", {
    method: "PATCH",
    headers: authHeader(accessToken),
    body: JSON.stringify({ region, mode }),
  });
}

export function joinPartyByCode(
  accessToken: string,
  inviteCode: string
): Promise<{ party: PartyDto }> {
  return requestJson("/api/v1/party/join", {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({ inviteCode }),
  });
}

export function inviteUserToParty(
  accessToken: string,
  targetUserId: string
): Promise<{ invite: PartyInviteDto }> {
  return requestJson("/api/v1/party/invite", {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({ targetUserId }),
  });
}

export function leaveParty(accessToken: string): Promise<{ ok: boolean }> {
  return requestJson("/api/v1/party/leave", {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({}),
  });
}

export function kickPartyMember(
  accessToken: string,
  targetUserId: string
): Promise<{ party: PartyDto | null }> {
  return requestJson("/api/v1/party/kick", {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({ targetUserId }),
  });
}

export function joinQueue(
  accessToken: string,
  region: RegionCode,
  mode: GameMode
): Promise<{ ticket: QueueTicketDto }> {
  return requestJson("/api/v1/queue/join", {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({ region, mode }),
  });
}

export function leaveQueue(accessToken: string): Promise<{ ok: boolean }> {
  return requestJson("/api/v1/queue/leave", {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({}),
  });
}

export function respondReadyCheck(
  accessToken: string,
  readyCheckId: string,
  accept: boolean
): Promise<
  | { status: "waiting"; readyCheck: ReadyCheckStateDto }
  | { status: "matched"; match: MatchLobbyDto }
  | { status: "cancelled"; dodgerUserIds: string[] }
> {
  return requestJson("/api/v1/ready-check/respond", {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({ readyCheckId, accept }),
  });
}

export function fetchActiveMatch(
  accessToken: string
): Promise<{ match: MatchLobbyDto | null }> {
  return requestJson("/api/v1/matches/active", {
    headers: authHeader(accessToken),
  });
}

export function markMatchStarted(
  accessToken: string,
  matchId: string
): Promise<{ match: MatchLobbyDto }> {
  return requestJson(`/api/v1/matches/${matchId}/start`, {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({}),
  });
}

export function sendLobbyChat(
  accessToken: string,
  matchId: string,
  channel: LobbyChatChannel,
  body: string
): Promise<{ message: LobbyChatMessageDto }> {
  return requestJson(`/api/v1/matches/${matchId}/chat`, {
    method: "POST",
    headers: authHeader(accessToken),
    body: JSON.stringify({ channel, body }),
  });
}
