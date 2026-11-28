import { describe, expect, it } from "vitest";
import { signAccessToken } from "../auth/crypto.js";
import { loadConfig } from "../config.js";
import {
  decryptRoomSecret,
  encryptRoomSecret,
  generatePartyInviteCode,
  generatePrivateMatchCredentials,
} from "../matchmaking/crypto.js";
import {
  computeDynamicSearchWindow,
  evaluatePartyMmr,
  tryFormPartyMatchedGame,
  type MatchmakingTicket,
} from "../matchmaking/engine.js";
import { buildServer } from "../server.js";
import { WsGateway, type MinimalWebSocket } from "../ws/gateway.js";

function makeTicket(overrides: Partial<MatchmakingTicket>): MatchmakingTicket {
  const memberIds = overrides.memberIds ?? ["u1"];
  const elo = overrides.effectiveMmr ?? 1000;
  const memberElos: Record<string, number> = {};
  for (const id of memberIds) {
    memberElos[id] = elo;
  }
  return {
    ticketId: overrides.ticketId ?? `t-${memberIds.join("-")}`,
    partyId: overrides.partyId ?? `p-${memberIds.join("-")}`,
    region: overrides.region ?? "EU",
    mode: overrides.mode ?? "2v2",
    partySize: overrides.partySize ?? (memberIds.length === 2 ? 2 : 1),
    memberIds,
    memberElos: overrides.memberElos ?? memberElos,
    effectiveMmr: elo,
    queuedAtMs: overrides.queuedAtMs ?? 1_000_000,
    priority: overrides.priority ?? false,
  };
}

describe("Phase 1.4 Matchmaking, Party, Regions, Room Crypto & WS Gateway", () => {
  it("encrypts and decrypts private match room credentials with AES-256-GCM and rejects tampering", () => {
    const secret = "test-secret-for-room-credentials-123456";
    const { roomName, roomPassword } = generatePrivateMatchCredentials();
    expect(roomName).toMatch(/^RLRC[A-Z2-9]{6}$/);
    expect(roomPassword).toMatch(/^[A-Z2-9]{8}$/);
    expect(generatePartyInviteCode()).toMatch(/^[A-Z2-9]{8}$/);

    const encName = encryptRoomSecret(roomName, secret);
    const encPass = encryptRoomSecret(roomPassword, secret);
    expect(encName).not.toContain(roomName);
    expect(encPass).not.toContain(roomPassword);

    expect(decryptRoomSecret(encName, secret)).toBe(roomName);
    expect(decryptRoomSecret(encPass, secret)).toBe(roomPassword);

    // Tampered ciphertext must fail authentication tag verification
    const tampered = `${encPass.slice(0, -2)}AA`;
    expect(() => decryptRoomSecret(tampered, secret)).toThrow();
  });

  it("enforces High-MMR Duo rule and 3v3 wide-spread warning", () => {
    const duo2v2 = evaluatePartyMmr([1000, 1520], "2v2");
    expect(duo2v2.effectiveMmr).toBe(1520);
    expect(duo2v2.highMmrSpreadWarning).toBe(false);

    const duo3v3Wide = evaluatePartyMmr([1000, 1300], "3v3");
    expect(duo3v3Wide.effectiveMmr).toBe(1300);
    expect(duo3v3Wide.highMmrSpreadWarning).toBe(true);

    const duo3v3Close = evaluatePartyMmr([1150, 1250], "3v3");
    expect(duo3v3Close.effectiveMmr).toBe(1250);
    expect(duo3v3Close.highMmrSpreadWarning).toBe(false);
  });

  it("expands MMR search window progressively and caps at 320 Elo", () => {
    expect(computeDynamicSearchWindow(0)).toBe(60);
    expect(computeDynamicSearchWindow(20)).toBe(60);
    expect(computeDynamicSearchWindow(21)).toBe(100);
    expect(computeDynamicSearchWindow(36)).toBe(140);
    expect(computeDynamicSearchWindow(600)).toBe(320);
  });

  it("forms party-matched 2v2 games (Duo vs Duo & balanced Solo+Solo) without mixing Duos into Solo pools", () => {
    const now = 1_000_000;

    // 1 Duo + 2 Solos must NOT match in 2v2 (strictly party-matched)
    const mixed = [
      makeTicket({ memberIds: ["d1a", "d1b"], partySize: 2, effectiveMmr: 1200, queuedAtMs: now }),
      makeTicket({ memberIds: ["s1"], partySize: 1, effectiveMmr: 1200, queuedAtMs: now }),
      makeTicket({ memberIds: ["s2"], partySize: 1, effectiveMmr: 1200, queuedAtMs: now }),
    ];
    expect(tryFormPartyMatchedGame(mixed, "EU", "2v2", now)).toBeNull();

    // 2 Duos within window -> Duo vs Duo
    const twoDuos = [
      makeTicket({ memberIds: ["d1a", "d1b"], partySize: 2, effectiveMmr: 1200, queuedAtMs: now }),
      makeTicket({ memberIds: ["d2a", "d2b"], partySize: 2, effectiveMmr: 1245, queuedAtMs: now }),
    ];
    const duoMatch = tryFormPartyMatchedGame(twoDuos, "EU", "2v2", now);
    expect(duoMatch).not.toBeNull();
    expect(duoMatch?.blueUserIds).toEqual(["d1a", "d1b"]);
    expect(duoMatch?.orangeUserIds).toEqual(["d2a", "d2b"]);

    // 4 Solos -> balanced [lowest + highest] vs [mid1 + mid2]
    const fourSolos = [
      makeTicket({ memberIds: ["s1"], effectiveMmr: 1000, queuedAtMs: now }),
      makeTicket({ memberIds: ["s2"], effectiveMmr: 1020, queuedAtMs: now }),
      makeTicket({ memberIds: ["s3"], effectiveMmr: 1040, queuedAtMs: now }),
      makeTicket({ memberIds: ["s4"], effectiveMmr: 1060, queuedAtMs: now }),
    ];
    const soloMatch = tryFormPartyMatchedGame(fourSolos, "EU", "2v2", now);
    expect(soloMatch).not.toBeNull();
    expect(soloMatch?.blueUserIds).toEqual(["s1", "s4"]);
    expect(soloMatch?.orangeUserIds).toEqual(["s2", "s3"]);
  });

  it("forms party-matched 3v3 games (Duo+Solo vs Duo+Solo with inverse solo balancing & 6-Solo balanced)", () => {
    const now = 1_000_000;

    // Duo+Solo vs Duo+Solo: lower Duo (1200) gets higher Solo (1245); higher Duo (1250) gets lower Solo (1205)
    const tickets3v3 = [
      makeTicket({ mode: "3v3", memberIds: ["d1a", "d1b"], partySize: 2, effectiveMmr: 1200, queuedAtMs: now }),
      makeTicket({ mode: "3v3", memberIds: ["d2a", "d2b"], partySize: 2, effectiveMmr: 1250, queuedAtMs: now }),
      makeTicket({ mode: "3v3", memberIds: ["sLow"], partySize: 1, effectiveMmr: 1205, queuedAtMs: now }),
      makeTicket({ mode: "3v3", memberIds: ["sHigh"], partySize: 1, effectiveMmr: 1245, queuedAtMs: now }),
    ];
    const duoSoloMatch = tryFormPartyMatchedGame(tickets3v3, "EU", "3v3", now);
    expect(duoSoloMatch).not.toBeNull();
    expect(duoSoloMatch?.blueUserIds).toEqual(["d1a", "d1b", "sHigh"]);
    expect(duoSoloMatch?.orangeUserIds).toEqual(["d2a", "d2b", "sLow"]);

    // 6 Solos -> [0,3,4] vs [1,2,5]
    const sixSolos = [1000, 1010, 1020, 1030, 1040, 1050].map((mmr, i) =>
      makeTicket({ mode: "3v3", memberIds: [`u${i}`], effectiveMmr: mmr, queuedAtMs: now })
    );
    const solo3v3 = tryFormPartyMatchedGame(sixSolos, "EU", "3v3", now);
    expect(solo3v3).not.toBeNull();
    expect(solo3v3?.blueUserIds).toEqual(["u0", "u3", "u4"]);
    expect(solo3v3?.orangeUserIds).toEqual(["u1", "u2", "u5"]);
  });

  it("tracks presence, persists hydration snapshots, and drains sockets cleanly on graceful shutdown", async () => {
    const gateway = new WsGateway(null, () => false);
    const sentMessages: string[] = [];
    let closedCode: number | undefined;

    const fakeSocket: MinimalWebSocket = {
      readyState: 1,
      send(data) {
        sentMessages.push(data);
      },
      close(code) {
        closedCode = code;
      },
      on() {
        // noop
      },
    };

    const userId = "00000000-0000-4000-8000-000000000001";
    expect(gateway.getUserPresence(userId)).toBe("offline");

    gateway.registerConnection(userId, fakeSocket);
    expect(gateway.getUserPresence(userId)).toBe("online");

    gateway.setUserActivityStatus(userId, "in_queue");
    expect(gateway.getUserPresence(userId)).toBe("in_queue");

    await gateway.persistHydrationSnapshot(userId, { queued: true, mode: "2v2" });
    const snap = await gateway.readHydrationSnapshot(userId);
    expect(snap).toEqual({ queued: true, mode: "2v2" });

    gateway.gracefulDrain("Rolling restart");
    expect(closedCode).toBe(1001);
    expect(
      sentMessages.some((msg) => msg.includes('"type":"maintenance_notice"'))
    ).toBe(true);
  });

  it("triggers disconnect/reconnect lifecycle hooks and validates party settings route protection", async () => {
    const gateway = new WsGateway(null, () => false);
    const events: string[] = [];

    gateway.setHydrationProvider({
      async getHydrationPayload() {
        return gateway.buildDefaultHydration();
      },
      async handleWsLobbyChat() {},
      async getActiveRegions() {
        return ["EU", "NA-E"];
      },
      onUserConnected(uid) {
        events.push(`connect:${uid}`);
      },
      onUserDisconnected(uid) {
        events.push(`disconnect:${uid}`);
      },
    });

    const sock: MinimalWebSocket = {
      readyState: 1,
      send() {},
      close() {},
      on() {},
    };
    const uid = "00000000-0000-4000-8000-000000000042";

    gateway.registerConnection(uid, sock);
    expect(gateway.hasActiveConnection(uid)).toBe(true);
    gateway.unregisterConnection(uid, sock);
    expect(gateway.hasActiveConnection(uid)).toBe(false);
    expect(events).toEqual([`connect:${uid}`, `disconnect:${uid}`]);

    const config = loadConfig({ NODE_ENV: "test" });
    const { app } = await buildServer(config);
    const settingsRes = await app.inject({
      method: "PATCH",
      url: "/api/v1/party/settings",
      payload: { region: "EU", mode: "3v3" },
    });
    expect(settingsRes.statusCode).toBe(401);
    await app.close();
  });

  it("serves regional ping probe, region status, honest empty queue counts, and blocks VPN on queue join", async () => {
    const config = loadConfig({ NODE_ENV: "test" });
    const { app } = await buildServer(config);

    const pingRes = await app.inject({
      method: "GET",
      url: "/api/v1/regions/ping?region=EU",
    });
    expect(pingRes.statusCode).toBe(200);
    expect(pingRes.json()).toMatchObject({ region: "EU" });

    const regionsRes = await app.inject({
      method: "GET",
      url: "/api/v1/regions",
    });
    expect(regionsRes.statusCode).toBe(200);
    const regionsBody = regionsRes.json() as {
      regions: Array<{ region: string; enabled: boolean }>;
    };
    const enabledRegions = regionsBody.regions
      .filter((r) => r.enabled)
      .map((r) => r.region);
    expect(enabledRegions).toEqual(["EU", "NA-E"]);

    const countsRes = await app.inject({
      method: "GET",
      url: "/api/v1/queue/counts",
    });
    expect(countsRes.statusCode).toBe(200);
    const countsBody = countsRes.json() as {
      counts: Array<{ playersInQueue: number; estimatedWaitSeconds: number | null }>;
    };
    expect(countsBody.counts.every((c) => c.playersInQueue === 0)).toBe(true);
    expect(countsBody.counts.every((c) => c.estimatedWaitSeconds === null)).toBe(
      true
    );

    // Unauthenticated queue join -> 401
    const unauthRes = await app.inject({
      method: "POST",
      url: "/api/v1/queue/join",
      payload: { region: "EU", mode: "2v2" },
    });
    expect(unauthRes.statusCode).toBe(401);

    // Authenticated queue join from known Datacenter ASN -> 403 VPN_OR_DATACENTER_BLOCKED
    const token = await signAccessToken(
      {
        sub: "00000000-0000-4000-8000-000000000009",
        role: "player",
        username: "testpilot",
      },
      config.JWT_ACCESS_SECRET
    );
    const vpnRes = await app.inject({
      method: "POST",
      url: "/api/v1/queue/join",
      headers: {
        Authorization: `Bearer ${token}`,
        "x-client-asn": "AS14061",
      },
      payload: { region: "EU", mode: "2v2" },
    });
    expect(vpnRes.statusCode).toBe(403);
    expect((vpnRes.json() as { code: string }).code).toBe(
      "VPN_OR_DATACENTER_BLOCKED"
    );

    await app.close();
  });
});
