import { describe, expect, it } from "vitest";
import {
  hashPassword,
  hashSaltedSha256,
  signAccessToken,
  signOnboardingToken,
  verifyAccessToken,
  verifyOnboardingToken,
  verifyPassword,
} from "../auth/crypto.js";
import {
  extractSteamId64FromClaimedId,
  verifySmsCode,
  verifySteamPlaytime,
} from "../auth/providers.js";
import { loadConfig } from "../config.js";
import { buildServer } from "../server.js";

describe("Phase 1.2 Auth Core & Smurf Entry Gate", () => {
  it("hashes and verifies passwords strictly with Argon2id", async () => {
    const digest = await hashPassword("PrecisionPro#2026!");
    expect(digest.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(digest, "PrecisionPro#2026!")).toBe(true);
    expect(await verifyPassword(digest, "WrongPassword#2026")).toBe(false);
  });

  it("enforces JWT audience separation between access and onboarding tokens", async () => {
    const secret = "unit-test-secret-at-least-32-bytes-long";
    const access = await signAccessToken(
      { sub: "user-1", role: "player", username: "oktay" },
      secret
    );
    const onboard = await signOnboardingToken(
      {
        provider: "steam",
        providerUid: "76561198000000001",
        displayName: "Oktay",
        playtimeMinutesVerified: 4500,
        requiresSms: false,
      },
      secret
    );

    expect(await verifyAccessToken(access, secret)).toMatchObject({
      sub: "user-1",
      username: "oktay",
    });
    // Audience swap must fail
    expect(await verifyAccessToken(onboard, secret)).toBeNull();
    expect(await verifyOnboardingToken(access, secret)).toBeNull();
  });

  it("enforces >= 50 hours (3000 minutes) Rocket League playtime on Steam", async () => {
    const mockLow = (async () =>
      new Response(
        JSON.stringify({
          response: { games: [{ appid: 252950, playtime_forever: 2999 }] },
        }),
        { status: 200 }
      )) as typeof fetch;

    const mockPrivate = (async () =>
      new Response(JSON.stringify({ response: {} }), {
        status: 200,
      })) as typeof fetch;

    const mockValid = (async () =>
      new Response(
        JSON.stringify({
          response: { games: [{ appid: 252950, playtime_forever: 3600 }] },
        }),
        { status: 200 }
      )) as typeof fetch;

    expect(
      await verifySteamPlaytime("76561198000000001", "fake-key", mockLow)
    ).toMatchObject({ ok: false, code: "STEAM_PLAYTIME_INSUFFICIENT" });

    expect(
      await verifySteamPlaytime("76561198000000001", "fake-key", mockPrivate)
    ).toMatchObject({ ok: false, code: "STEAM_PROFILE_PRIVATE" });

    expect(
      await verifySteamPlaytime("76561198000000001", "fake-key", mockValid)
    ).toEqual({ ok: true, playtimeMinutes: 3600 });
  });

  it("extracts valid 17-digit SteamID64 and validates closed-beta Mock SMS", () => {
    expect(
      extractSteamId64FromClaimedId(
        "https://steamcommunity.com/openid/id/76561198012345678"
      )
    ).toBe("76561198012345678");
    expect(
      extractSteamId64FromClaimedId("https://evil.example/id/76561198012345678")
    ).toBeNull();

    const cfg = loadConfig({ SMS_PROVIDER: "mock", SMS_MOCK_WHITELIST_CODE: "000000" });
    expect(verifySmsCode("000000", cfg)).toEqual({ ok: true });
    expect(verifySmsCode("999999", cfg)).toMatchObject({ ok: false });

    const h1 = hashSaltedSha256("+905551234567", cfg.PHONE_HASH_SALT);
    expect(h1).toHaveLength(64);
  });

  it("rejects Steam sandbox onboarding under 50h and accepts >=50h / Epic", async () => {
    const config = loadConfig({ NODE_ENV: "test", EPIC_SANDBOX_MODE: "true" });
    const { app } = await buildServer(config);

    const lowSteam = await app.inject({
      method: "POST",
      url: "/api/v1/auth/dev/sandbox-onboard",
      payload: {
        provider: "steam",
        providerUid: "76561198000000011",
        displayName: "SmurfTest",
        playtimeMinutes: 1200,
      },
    });
    expect(lowSteam.statusCode).toBe(403);

    const okSteam = await app.inject({
      method: "POST",
      url: "/api/v1/auth/dev/sandbox-onboard",
      payload: {
        provider: "steam",
        providerUid: "76561198000000012",
        displayName: "VeteranSteam",
        playtimeMinutes: 4200,
      },
    });
    expect(okSteam.statusCode).toBe(200);
    expect((okSteam.json() as { requiresSms: boolean }).requiresSms).toBe(false);

    const okEpic = await app.inject({
      method: "POST",
      url: "/api/v1/auth/dev/sandbox-onboard",
      payload: {
        provider: "epic",
        providerUid: "epic-acct-001",
        displayName: "EpicPlayer",
      },
    });
    expect(okEpic.statusCode).toBe(200);
    expect((okEpic.json() as { requiresSms: boolean }).requiresSms).toBe(true);

    await app.close();
  });
});
