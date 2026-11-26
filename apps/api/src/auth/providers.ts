import { STEAM_MIN_PLAYTIME_MINUTES } from "@rlrc/shared-types";
import type { ApiConfig } from "../config.js";

const STEAM_OPENID_ENDPOINT = "https://steamcommunity.com/openid/login";
const ROCKET_LEAGUE_STEAM_APP_ID = 252950;

export type FetchLike = typeof fetch;

export function buildSteamOpenIdRedirectUrl(config: ApiConfig): string {
  const params = new URLSearchParams({
    "openid.ns": "http://specs.openid.net/auth/2.0",
    "openid.mode": "checkid_setup",
    "openid.return_to": config.STEAM_OPENID_RETURN_URL,
    "openid.realm": config.STEAM_OPENID_REALM,
    "openid.identity": "http://specs.openid.net/auth/2.0/identifier_select",
    "openid.claimed_id": "http://specs.openid.net/auth/2.0/identifier_select",
  });
  return `${STEAM_OPENID_ENDPOINT}?${params.toString()}`;
}

export function extractSteamId64FromClaimedId(claimedId: string): string | null {
  const match = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/.exec(
    claimedId.trim()
  );
  return match?.[1] ?? null;
}

export async function verifySteamOpenIdCallback(
  query: Record<string, string | undefined>,
  fetchFn: FetchLike = fetch
): Promise<{ ok: true; steamId64: string } | { ok: false; code: string }> {
  const claimedId = query["openid.claimed_id"];
  if (!claimedId) {
    return { ok: false, code: "STEAM_MISSING_CLAIMED_ID" };
  }

  const steamId64 = extractSteamId64FromClaimedId(claimedId);
  if (!steamId64) {
    return { ok: false, code: "STEAM_INVALID_CLAIMED_ID" };
  }

  const verifyBody = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (k.startsWith("openid.") && typeof v === "string") {
      verifyBody.set(k, v);
    }
  }
  verifyBody.set("openid.mode", "check_authentication");

  const res = await fetchFn(STEAM_OPENID_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: verifyBody.toString(),
  });

  if (!res.ok) {
    return { ok: false, code: "STEAM_OPENID_UPSTREAM_ERROR" };
  }

  const text = await res.text();
  if (!text.includes("is_valid:true")) {
    return { ok: false, code: "STEAM_OPENID_INVALID_SIGNATURE" };
  }

  return { ok: true, steamId64 };
}

export type PlaytimeCheckResult =
  | { ok: true; playtimeMinutes: number }
  | {
      ok: false;
      code:
        | "STEAM_API_KEY_MISSING"
        | "STEAM_PROFILE_PRIVATE"
        | "STEAM_PLAYTIME_INSUFFICIENT"
        | "STEAM_API_ERROR";
      playtimeMinutes?: number;
    };

/**
 * Enforces >= 50 hours (3000 minutes) Rocket League playtime via Steam Web API.
 */
export async function verifySteamPlaytime(
  steamId64: string,
  steamWebApiKey: string | undefined,
  fetchFn: FetchLike = fetch
): Promise<PlaytimeCheckResult> {
  if (!steamWebApiKey) {
    return { ok: false, code: "STEAM_API_KEY_MISSING" };
  }

  const url = new URL(
    "https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/"
  );
  url.searchParams.set("key", steamWebApiKey);
  url.searchParams.set("steamid", steamId64);
  url.searchParams.set("include_played_free_games", "true");
  url.searchParams.set("appids_filter[0]", String(ROCKET_LEAGUE_STEAM_APP_ID));

  const res = await fetchFn(url.toString());
  if (!res.ok) {
    return { ok: false, code: "STEAM_API_ERROR" };
  }

  const data = (await res.json()) as {
    response?: {
      games?: Array<{ appid: number; playtime_forever?: number }>;
    };
  };

  const games = data.response?.games;
  if (!games) {
    return { ok: false, code: "STEAM_PROFILE_PRIVATE" };
  }

  const rlGame = games.find((g) => g.appid === ROCKET_LEAGUE_STEAM_APP_ID);
  const playtimeMinutes = rlGame?.playtime_forever ?? 0;

  if (playtimeMinutes < STEAM_MIN_PLAYTIME_MINUTES) {
    return {
      ok: false,
      code: "STEAM_PLAYTIME_INSUFFICIENT",
      playtimeMinutes,
    };
  }

  return { ok: true, playtimeMinutes };
}

export function buildEpicAuthorizeUrl(config: ApiConfig, state: string): string {
  const url = new URL("https://www.epicgames.com/id/authorize");
  url.searchParams.set("client_id", config.EPIC_CLIENT_ID ?? "sandbox-client");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "basic_profile");
  url.searchParams.set("redirect_uri", config.EPIC_REDIRECT_URI);
  url.searchParams.set("state", state);
  return url.toString();
}

export function verifySmsCode(
  smsCode: string,
  config: ApiConfig
): { ok: true } | { ok: false; code: string } {
  if (config.SMS_PROVIDER === "mock") {
    if (smsCode === config.SMS_MOCK_WHITELIST_CODE) {
      return { ok: true };
    }
    return { ok: false, code: "SMS_CODE_INVALID" };
  }

  // Twilio Verify + Turnstile + Daily Spend Cap activates in Phase 2.4
  return { ok: false, code: "SMS_PROVIDER_NOT_ACTIVE_YET" };
}
