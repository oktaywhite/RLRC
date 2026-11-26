import {
  authSessions,
  bans,
  deviceFingerprints,
  type DbClient,
} from "@rlrc/db";
import {
  SecurityHeartbeatRequestSchema,
  SecurityStatusResponseSchema,
} from "@rlrc/shared-types";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { requireAuth } from "../auth/routes.js";
import type { ApiConfig } from "../config.js";
import {
  getActiveUserSanctions,
  recordAndVerifyDeviceHwid,
} from "./hwid.js";
import {
  assessNetworkRisk,
  normalizeIpAddress,
  parseAsnList,
  parseCsvList,
} from "./network.js";

function extractRequestAsn(req: FastifyRequest): number | null {
  const header = req.headers["x-client-asn"] ?? req.headers["cf-ipasn"];
  if (typeof header !== "string") return null;
  const parsed = Number.parseInt(header.replace(/^AS/i, "").trim(), 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

async function loadRecentlyBannedIps(db: DbClient): Promise<Set<string>> {
  const rows = await db
    .select({ ipAddress: authSessions.ipAddress })
    .from(authSessions)
    .innerJoin(bans, eq(authSessions.userId, bans.userId))
    .where(
      and(
        inArray(bans.banType, ["permanent_hwid_ban", "ban_evasion"]),
        isNull(bans.revokedAt)
      )
    )
    .orderBy(desc(authSessions.createdAt))
    .limit(500);

  const ips = new Set<string>();
  for (const row of rows) {
    const ip = normalizeIpAddress(row.ipAddress);
    if (ip) ips.add(ip);
  }
  return ips;
}

export function registerSecurityRoutes(
  app: FastifyInstance,
  config: ApiConfig,
  db: DbClient | null
): void {
  const ensureDb = async (reply: FastifyReply): Promise<DbClient | null> => {
    if (!db) {
      await reply.code(503).send({
        code: "DATABASE_NOT_CONFIGURED",
        message: "PostgreSQL database is not configured",
      });
      return null;
    }
    return db;
  };

  /**
   * Registers/updates client's 5-component locally-hashed HWID fingerprint,
   * evaluates 2+ component Ban Evasion & VPN/Datacenter ASN rules,
   * and returns authoritative sanction status.
   */
  app.post("/api/v1/security/heartbeat", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAuth(req, reply, config);
    if (!claims) return;

    const parsed = SecurityHeartbeatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      });
    }

    const recentlyBannedIps = await loadRecentlyBannedIps(activeDb);
    const network = assessNetworkRisk({
      ipAddress: req.ip,
      asn: extractRequestAsn(req),
      blockedVpnCidrs: parseCsvList(config.BLOCKED_VPN_CIDRS),
      blockedDatacenterCidrs: parseCsvList(config.BLOCKED_DATACENTER_CIDRS),
      blockedAsns: parseAsnList(config.BLOCKED_DATACENTER_ASNS),
      recentlyBannedIps,
    });

    if (network.flagForModReview) {
      app.log.warn(
        { userId: claims.sub, networkRisk: network.risk },
        "Shared IP with recently banned account (CGNAT-safe: review flag only, no auto-ban)"
      );
    }

    const hwidResult = await recordAndVerifyDeviceHwid(
      activeDb,
      config,
      claims.sub,
      parsed.data.hwid
    );

    if (hwidResult.isBanEvasion) {
      return reply.code(403).send({
        code: "BAN_EVASION_DETECTED",
        matchedComponentCount: hwidResult.matchedComponents.length,
        message:
          "Hardware ban evasion detected (2+ device components matched an active ban)",
      });
    }

    if (network.blockEntry) {
      return reply.code(403).send({
        code: "VPN_OR_DATACENTER_BLOCKED",
        networkRisk: network.risk,
        message:
          network.reason ??
          "VPN or datacenter connection is not permitted for competitive queues",
      });
    }

    return SecurityStatusResponseSchema.parse({
      allowedToQueue: hwidResult.allowedToQueue,
      permanentlyBanned: hwidResult.permanentlyBanned,
      activeSanctions: hwidResult.activeSanctions,
      deviceRegistered: true,
      deviceFlagged: hwidResult.flagged,
      networkRisk: network.risk,
    });
  });

  /**
   * Returns current active sanctions, cooldowns, and device integrity state for the authenticated user.
   */
  app.get("/api/v1/security/status", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAuth(req, reply, config);
    if (!claims) return;

    const sanctions = await getActiveUserSanctions(activeDb, claims.sub);
    const devices = await activeDb
      .select({ flagged: deviceFingerprints.flagged })
      .from(deviceFingerprints)
      .where(eq(deviceFingerprints.userId, claims.sub));

    const recentlyBannedIps = await loadRecentlyBannedIps(activeDb);
    const network = assessNetworkRisk({
      ipAddress: req.ip,
      asn: extractRequestAsn(req),
      blockedVpnCidrs: parseCsvList(config.BLOCKED_VPN_CIDRS),
      blockedDatacenterCidrs: parseCsvList(config.BLOCKED_DATACENTER_CIDRS),
      blockedAsns: parseAsnList(config.BLOCKED_DATACENTER_ASNS),
      recentlyBannedIps,
    });

    return SecurityStatusResponseSchema.parse({
      allowedToQueue: sanctions.allowedToQueue && !network.blockEntry,
      permanentlyBanned: sanctions.permanentlyBanned,
      activeSanctions: sanctions.activeSanctions,
      deviceRegistered: devices.length > 0,
      deviceFlagged: devices.some((d) => d.flagged),
      networkRisk: network.risk,
    });
  });
}
