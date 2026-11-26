import {
  authSessions,
  bans,
  deviceFingerprints,
  type DbClient,
} from "@rlrc/db";
import {
  ActiveSanctionDtoSchema,
  BAN_EVASION_MIN_MATCHING_COMPONENTS,
  type ActiveSanctionDto,
  type BanType,
  type HwidFingerprintPayload,
} from "@rlrc/shared-types";
import { and, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { hashSaltedSha256, safeEqualHex } from "../auth/crypto.js";
import type { ApiConfig } from "../config.js";

export type HwidComponentKey =
  | "motherboard"
  | "disk"
  | "cpu"
  | "machine_guid"
  | "tpm";

export interface PepperedHwidComponents {
  motherboard: string;
  disk: string;
  cpu: string;
  machine_guid: string;
  tpm: string | null;
  composite: string;
}

export interface BannedHwidRecord {
  banId: string;
  bannedUserId: string;
  components: Record<string, string>;
}

export interface HwidEvasionEvaluation {
  isBanEvasion: boolean;
  matchCount: number;
  matchedComponents: HwidComponentKey[];
  matchedBanId: string | null;
  matchedBannedUserId: string | null;
}

const PERMANENT_BAN_TYPES: readonly BanType[] = [
  "permanent_hwid_ban",
  "ban_evasion",
];

const QUEUE_BLOCKING_BAN_TYPES: ReadonlySet<BanType> = new Set([
  "queue_cooldown",
  "leaver_cooldown",
  "competitive_ban",
  "permanent_hwid_ban",
  "ban_evasion",
]);

/**
 * Re-hashes client-supplied SHA-256 component hashes with server-side HWID_HASH_SALT
 * (double-salted SHA-256). Raw hardware serials never reach this layer.
 */
export function pepperHwidPayload(
  payload: HwidFingerprintPayload,
  serverSalt: string
): PepperedHwidComponents {
  return {
    motherboard: hashSaltedSha256(
      `mb:${payload.motherboardHash.toLowerCase()}`,
      serverSalt
    ),
    disk: hashSaltedSha256(`disk:${payload.diskHash.toLowerCase()}`, serverSalt),
    cpu: hashSaltedSha256(`cpu:${payload.cpuHash.toLowerCase()}`, serverSalt),
    machine_guid: hashSaltedSha256(
      `guid:${payload.machineGuidHash.toLowerCase()}`,
      serverSalt
    ),
    tpm: payload.tpmHash
      ? hashSaltedSha256(`tpm:${payload.tpmHash.toLowerCase()}`, serverSalt)
      : null,
    composite: hashSaltedSha256(
      `composite:${payload.hwidCompositeHash.toLowerCase()}`,
      serverSalt
    ),
  };
}

export function toBannedComponentsRecord(
  peppered: PepperedHwidComponents
): Record<string, string> {
  const rec: Record<string, string> = {
    motherboard: peppered.motherboard,
    disk: peppered.disk,
    cpu: peppered.cpu,
    machine_guid: peppered.machine_guid,
  };
  if (peppered.tpm) {
    rec["tpm"] = peppered.tpm;
  }
  return rec;
}

/**
 * Compares 5 HWID/TPM components using constant-time equality.
 */
export function countMatchingHwidComponents(
  incoming: PepperedHwidComponents,
  bannedComponents: Record<string, string>
): { matchCount: number; matchedComponents: HwidComponentKey[] } {
  const matchedComponents: HwidComponentKey[] = [];

  const pairs: Array<[HwidComponentKey, string | null]> = [
    ["motherboard", incoming.motherboard],
    ["disk", incoming.disk],
    ["cpu", incoming.cpu],
    ["machine_guid", incoming.machine_guid],
    ["tpm", incoming.tpm],
  ];

  for (const [key, value] of pairs) {
    const bannedVal = bannedComponents[key];
    if (value && bannedVal && safeEqualHex(value, bannedVal)) {
      matchedComponents.push(key);
    }
  }

  return {
    matchCount: matchedComponents.length,
    matchedComponents,
  };
}

/**
 * Enforces GEMINI.md §3.3 HWID Ban Evasion rule:
 * - 0 or 1 matching component: DO NOT auto-ban (protects users who replace a single part).
 * - >= 2 matching components against any active HWID/evasion ban: automatic BAN_EVASION block.
 */
export function evaluateHwidBanEvasion(
  incoming: PepperedHwidComponents,
  activeBannedRecords: readonly BannedHwidRecord[]
): HwidEvasionEvaluation {
  let best: HwidEvasionEvaluation = {
    isBanEvasion: false,
    matchCount: 0,
    matchedComponents: [],
    matchedBanId: null,
    matchedBannedUserId: null,
  };

  for (const record of activeBannedRecords) {
    const { matchCount, matchedComponents } = countMatchingHwidComponents(
      incoming,
      record.components
    );
    if (matchCount > best.matchCount) {
      best = {
        isBanEvasion: matchCount >= BAN_EVASION_MIN_MATCHING_COMPONENTS,
        matchCount,
        matchedComponents,
        matchedBanId: record.banId,
        matchedBannedUserId: record.bannedUserId,
      };
    }
  }

  return best;
}

export async function loadActiveHwidBans(
  db: DbClient
): Promise<BannedHwidRecord[]> {
  const now = new Date();
  const rows = await db
    .select({
      id: bans.id,
      userId: bans.userId,
      bannedHwidComponents: bans.bannedHwidComponents,
    })
    .from(bans)
    .where(
      and(
        inArray(bans.banType, [...PERMANENT_BAN_TYPES]),
        isNull(bans.revokedAt),
        or(isNull(bans.expiresAt), gt(bans.expiresAt, now))
      )
    );

  return rows
    .filter((row) => Object.keys(row.bannedHwidComponents).length > 0)
    .map((row) => ({
      banId: row.id,
      bannedUserId: row.userId,
      components: row.bannedHwidComponents,
    }));
}

export async function getActiveUserSanctions(
  db: DbClient,
  userId: string
): Promise<{
  activeSanctions: ActiveSanctionDto[];
  permanentlyBanned: boolean;
  allowedToQueue: boolean;
}> {
  const now = new Date();
  const rows = await db
    .select()
    .from(bans)
    .where(
      and(
        eq(bans.userId, userId),
        isNull(bans.revokedAt),
        or(isNull(bans.expiresAt), gt(bans.expiresAt, now))
      )
    )
    .orderBy(desc(bans.createdAt));

  const activeSanctions = rows.map((row) =>
    ActiveSanctionDtoSchema.parse({
      id: row.id,
      banType: row.banType,
      reason: row.reason,
      expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    })
  );

  const permanentlyBanned = activeSanctions.some((s) =>
    PERMANENT_BAN_TYPES.includes(s.banType)
  );
  const blockedFromQueue = activeSanctions.some((s) =>
    QUEUE_BLOCKING_BAN_TYPES.has(s.banType)
  );

  return {
    activeSanctions,
    permanentlyBanned,
    allowedToQueue: !blockedFromQueue,
  };
}

/**
 * Checks whether a new signup carries a banned phone hash, provider UID, or >=2 HWID components.
 */
export async function checkIdentityOrHwidBanned(
  db: DbClient,
  config: ApiConfig,
  params: {
    providerUid?: string;
    phoneHash?: string | null;
    hwid?: HwidFingerprintPayload;
  }
): Promise<
  | { blocked: false }
  | {
      blocked: true;
      code: "BAN_EVASION_DETECTED" | "ACCOUNT_OR_IDENTITY_BANNED";
      message: string;
      matchedComponents?: HwidComponentKey[];
    }
> {
  const now = new Date();
  const activePermanentBans = await db
    .select()
    .from(bans)
    .where(
      and(
        inArray(bans.banType, [...PERMANENT_BAN_TYPES]),
        isNull(bans.revokedAt),
        or(isNull(bans.expiresAt), gt(bans.expiresAt, now))
      )
    );

  for (const banRow of activePermanentBans) {
    if (
      params.phoneHash &&
      banRow.bannedPhoneHash &&
      safeEqualHex(params.phoneHash, banRow.bannedPhoneHash)
    ) {
      return {
        blocked: true,
        code: "ACCOUNT_OR_IDENTITY_BANNED",
        message: "This phone identity is associated with an active ban",
      };
    }

    if (
      params.providerUid &&
      banRow.bannedProviderUids.includes(params.providerUid)
    ) {
      return {
        blocked: true,
        code: "ACCOUNT_OR_IDENTITY_BANNED",
        message: "This platform account is associated with an active ban",
      };
    }
  }

  if (params.hwid) {
    const peppered = pepperHwidPayload(params.hwid, config.HWID_HASH_SALT);
    const bannedRecords = activePermanentBans
      .filter((row) => Object.keys(row.bannedHwidComponents).length > 0)
      .map((row) => ({
        banId: row.id,
        bannedUserId: row.userId,
        components: row.bannedHwidComponents,
      }));

    const evaluation = evaluateHwidBanEvasion(peppered, bannedRecords);
    if (evaluation.isBanEvasion) {
      return {
        blocked: true,
        code: "BAN_EVASION_DETECTED",
        message: `Hardware ban evasion blocked (${evaluation.matchCount}/5 components matched an active HWID ban)`,
        matchedComponents: evaluation.matchedComponents,
      };
    }
  }

  return { blocked: false };
}

/**
 * Records/updates a user's 5-component device fingerprint and enforces 2+ component Ban Evasion.
 * If evasion is detected, automatically records a `ban_evasion` sanction and revokes all active sessions.
 */
export async function recordAndVerifyDeviceHwid(
  db: DbClient,
  config: ApiConfig,
  userId: string,
  payload: HwidFingerprintPayload
): Promise<{
  flagged: boolean;
  isBanEvasion: boolean;
  matchedComponents: HwidComponentKey[];
  activeSanctions: ActiveSanctionDto[];
  permanentlyBanned: boolean;
  allowedToQueue: boolean;
}> {
  const peppered = pepperHwidPayload(payload, config.HWID_HASH_SALT);
  const activeBannedRecords = await loadActiveHwidBans(db);
  const evaluation = evaluateHwidBanEvasion(peppered, activeBannedRecords);

  const existingDevice = await db
    .select({ id: deviceFingerprints.id, flagged: deviceFingerprints.flagged })
    .from(deviceFingerprints)
    .where(
      and(
        eq(deviceFingerprints.userId, userId),
        eq(deviceFingerprints.hwidCompositeHash, peppered.composite)
      )
    )
    .limit(1);

  const now = new Date();
  const isFlagged = evaluation.isBanEvasion || (existingDevice[0]?.flagged ?? false);

  if (existingDevice[0]) {
    await db
      .update(deviceFingerprints)
      .set({
        motherboardHash: peppered.motherboard,
        diskHash: peppered.disk,
        cpuHash: peppered.cpu,
        machineGuidHash: peppered.machine_guid,
        tpmHash: peppered.tpm,
        flagged: isFlagged,
        lastSeenAt: now,
      })
      .where(eq(deviceFingerprints.id, existingDevice[0].id));
  } else {
    await db.insert(deviceFingerprints).values({
      userId,
      hwidCompositeHash: peppered.composite,
      motherboardHash: peppered.motherboard,
      diskHash: peppered.disk,
      cpuHash: peppered.cpu,
      machineGuidHash: peppered.machine_guid,
      tpmHash: peppered.tpm,
      flagged: isFlagged,
      lastSeenAt: now,
    });
  }

  if (evaluation.isBanEvasion) {
    const currentStatus = await getActiveUserSanctions(db, userId);
    if (!currentStatus.permanentlyBanned) {
      await db.insert(bans).values({
        userId,
        banType: "ban_evasion",
        reason: `Automatic HWID ban evasion detection (${evaluation.matchCount}/5 components matched active ban ${evaluation.matchedBanId ?? "unknown"})`,
        bannedHwidComponents: toBannedComponentsRecord(peppered),
      });
    }

    // Revoke all active sessions immediately
    await db
      .update(authSessions)
      .set({ revokedAt: now })
      .where(and(eq(authSessions.userId, userId), isNull(authSessions.revokedAt)));
  }

  const finalSanctions = await getActiveUserSanctions(db, userId);

  return {
    flagged: isFlagged,
    isBanEvasion: evaluation.isBanEvasion,
    matchedComponents: evaluation.matchedComponents,
    activeSanctions: finalSanctions.activeSanctions,
    permanentlyBanned: finalSanctions.permanentlyBanned,
    allowedToQueue: finalSanctions.allowedToQueue,
  };
}
