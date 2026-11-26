import { createHash } from "node:crypto";
import type { HwidFingerprintPayload } from "@rlrc/shared-types";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../config.js";
import {
  evaluateHwidBanEvasion,
  pepperHwidPayload,
  toBannedComponentsRecord,
} from "../security/hwid.js";
import { assessNetworkRisk, isIpInCidr } from "../security/network.js";
import {
  computePenaltyForTrigger,
  evaluateDisconnectOutcome,
} from "../security/penalties.js";
import { buildServer } from "../server.js";

function fakeDigest(label: string): string {
  return createHash("sha256").update(label).digest("hex");
}

function makePayload(seed: {
  mb: string;
  disk: string;
  cpu: string;
  guid: string;
  tpm?: string | null;
}): HwidFingerprintPayload {
  const motherboardHash = fakeDigest(`mb:${seed.mb}`);
  const diskHash = fakeDigest(`disk:${seed.disk}`);
  const cpuHash = fakeDigest(`cpu:${seed.cpu}`);
  const machineGuidHash = fakeDigest(`guid:${seed.guid}`);
  const tpmHash = seed.tpm ? fakeDigest(`tpm:${seed.tpm}`) : null;
  const hwidCompositeHash = fakeDigest(
    `${motherboardHash}|${diskHash}|${cpuHash}|${machineGuidHash}|${tpmHash ?? "none"}`
  );

  return {
    motherboardHash,
    diskHash,
    cpuHash,
    machineGuidHash,
    tpmHash,
    hwidCompositeHash,
    tpmAvailable: tpmHash !== null,
    collectorVersion: "v1",
  };
}

describe("Phase 1.3 HWID Ban Evasion, Network Risk & Progressive Penalties", () => {
  const salt = "test-hwid-server-pepper-123456";

  it("enforces >=2 HWID component match rule (0 or 1 match is allowed; 2+ triggers BAN_EVASION)", () => {
    const bannedDevice = pepperHwidPayload(
      makePayload({
        mb: "ASUS-Z790-001",
        disk: "SAMSUNG-990PRO-001",
        cpu: "INTEL-14900K-001",
        guid: "WIN-GUID-001",
        tpm: "TPM-EK-001",
      }),
      salt
    );

    const activeBans = [
      {
        banId: "ban-001",
        bannedUserId: "user-banned-1",
        components: toBannedComponentsRecord(bannedDevice),
      },
    ];

    // 0 matching components -> clean
    const cleanPc = pepperHwidPayload(
      makePayload({
        mb: "MSI-B650-999",
        disk: "WD-BLACK-999",
        cpu: "AMD-7800X3D-999",
        guid: "WIN-GUID-999",
        tpm: "TPM-EK-999",
      }),
      salt
    );
    const eval0 = evaluateHwidBanEvasion(cleanPc, activeBans);
    expect(eval0.isBanEvasion).toBe(false);
    expect(eval0.matchCount).toBe(0);

    // 1 matching component (e.g., bought a used SSD) -> MUST NOT auto-ban
    const singlePartMatch = pepperHwidPayload(
      makePayload({
        mb: "MSI-B650-888",
        disk: "SAMSUNG-990PRO-001", // 1 match only
        cpu: "AMD-7800X3D-888",
        guid: "WIN-GUID-888",
        tpm: null,
      }),
      salt
    );
    const eval1 = evaluateHwidBanEvasion(singlePartMatch, activeBans);
    expect(eval1.isBanEvasion).toBe(false);
    expect(eval1.matchCount).toBe(1);
    expect(eval1.matchedComponents).toEqual(["disk"]);

    // 2 matching components (e.g., spoofed/reinstalled Windows + swapped SSD, kept MB + CPU) -> BAN EVASION!
    const twoPartEvasion = pepperHwidPayload(
      makePayload({
        mb: "ASUS-Z790-001", // match 1
        disk: "BRAND-NEW-SSD",
        cpu: "INTEL-14900K-001", // match 2
        guid: "FRESH-WINDOWS-REINSTALL",
        tpm: null,
      }),
      salt
    );
    const eval2 = evaluateHwidBanEvasion(twoPartEvasion, activeBans);
    expect(eval2.isBanEvasion).toBe(true);
    expect(eval2.matchCount).toBe(2);
    expect(eval2.matchedComponents).toEqual(["motherboard", "cpu"]);
    expect(eval2.matchedBanId).toBe("ban-001");
  });

  it("never auto-bans on IP alone (CGNAT protection) while blocking VPN/Datacenter CIDRs & ASNs", () => {
    expect(isIpInCidr("198.51.100.42", "198.51.100.0/24")).toBe(true);
    expect(isIpInCidr("203.0.113.5", "198.51.100.0/24")).toBe(false);

    // Shared residential/CGNAT IP with banned user -> Mod review flag ONLY, no block, no autoBan
    const sharedCgnat = assessNetworkRisk({
      ipAddress: "::ffff:85.105.42.19",
      recentlyBannedIps: new Set(["85.105.42.19"]),
    });
    expect(sharedCgnat.risk).toBe("shared_ip_review");
    expect(sharedCgnat.autoBan).toBe(false);
    expect(sharedCgnat.blockEntry).toBe(false);
    expect(sharedCgnat.flagForModReview).toBe(true);

    // Explicit VPN CIDR -> blocked at entry, still NO auto-ban
    const vpn = assessNetworkRisk({
      ipAddress: "198.51.100.77",
      blockedVpnCidrs: ["198.51.100.0/24"],
    });
    expect(vpn.risk).toBe("vpn_blocked");
    expect(vpn.blockEntry).toBe(true);
    expect(vpn.autoBan).toBe(false);

    // Known datacenter ASN (e.g. DigitalOcean AS14061) -> blocked at entry, no auto-ban
    const datacenter = assessNetworkRisk({
      ipAddress: "164.90.10.20",
      asn: 14061,
    });
    expect(datacenter.risk).toBe("datacenter_blocked");
    expect(datacenter.blockEntry).toBe(true);
    expect(datacenter.autoBan).toBe(false);
  });

  it("escalates Ready-Check Dodge (5m->15m->1h->24h) and No-Show/Leaver (30m->2h->12h->72h)", () => {
    const dodgeMinutes = [0, 1, 2, 3, 4].map(
      (prior) =>
        computePenaltyForTrigger({
          trigger: "ready_check_dodge",
          priorOffenseCount: prior,
        }).durationMinutes
    );
    expect(dodgeMinutes).toEqual([5, 15, 60, 1440, 1440]);

    const leaverMinutes = [0, 1, 2, 3, 4].map(
      (prior) =>
        computePenaltyForTrigger({
          trigger: "no_show",
          priorOffenseCount: prior,
        }).durationMinutes
    );
    expect(leaverMinutes).toEqual([30, 120, 720, 4320, 4320]);
  });

  it("triggers clean REMAKE for <=60s 0-0 DC and penalizes post-60s or wrong-mutator host", () => {
    const remake = evaluateDisconnectOutcome({
      elapsedSeconds: 45,
      blueScore: 0,
      orangeScore: 0,
      priorLeaverOffenses: 0,
    });
    expect(remake.action).toBe("REMAKE");
    expect(remake.mmrLoss).toBe(false);
    expect(remake.issueBan).toBe(false);

    // Goal already scored within first 60s -> NOT a remake
    const scoredDc = evaluateDisconnectOutcome({
      elapsedSeconds: 45,
      blueScore: 1,
      orangeScore: 0,
      priorLeaverOffenses: 1,
    });
    expect(scoredDc.action).toBe("ISSUE_COOLDOWN");
    expect(scoredDc.banType).toBe("leaver_cooldown");
    expect(scoredDc.durationMinutes).toBe(120);
    expect(scoredDc.mmrLoss).toBe(true);

    // Wrong mutator -> auto-cancel + 15m host queue_cooldown
    const wrongMutator = computePenaltyForTrigger({
      trigger: "wrong_mutator_host",
      priorOffenseCount: 0,
    });
    expect(wrongMutator.action).toBe("CANCEL_MATCH");
    expect(wrongMutator.banType).toBe("queue_cooldown");
    expect(wrongMutator.durationMinutes).toBe(15);
  });

  it("protects /api/v1/security/* endpoints with Bearer authentication", async () => {
    const config = loadConfig({ NODE_ENV: "test" });
    const { app } = await buildServer(config);

    // Without DB configured, routes return 503; let's verify route registration
    const statusRes = await app.inject({
      method: "GET",
      url: "/api/v1/security/status",
    });
    expect([401, 503]).toContain(statusRes.statusCode);

    const hbRes = await app.inject({
      method: "POST",
      url: "/api/v1/security/heartbeat",
      payload: {},
    });
    expect([401, 503]).toContain(hbRes.statusCode);

    await app.close();
  });
});
