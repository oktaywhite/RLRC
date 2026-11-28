import { randomBytes } from "node:crypto";
import {
  auditLogs,
  authSessions,
  bans,
  deviceFingerprints,
  linkedAccounts,
  matches,
  matchPlayers,
  playerRatings,
  regionFlags,
  users,
  type DbClient,
} from "@rlrc/db";
import { computeLevel, INITIAL_MU, INITIAL_SIGMA } from "@rlrc/rating";
import {
  AdminBanUserRequestSchema,
  AdminCancelMatchRequestSchema,
  AdminCreateTestUsersRequestSchema,
  AdminDeleteUserRequestSchema,
  AdminOverviewResponseSchema,
  AdminToggleMaintenanceRequestSchema,
  AdminToggleRegionRequestSchema,
  AdminUnbanUserRequestSchema,
  AdminUpdateUserRequestSchema,
  LAUNCH_ACTIVE_REGIONS,
  RegionCodeSchema,
  type AdminAuditLogDto,
  type AdminCreatedTestUserDto,
  type AdminMatchSummaryDto,
  type AdminUserSummaryDto,
  type RegionCode,
  type TrustTier,
} from "@rlrc/shared-types";
import { and, desc, eq, gt, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  generateOpaqueToken,
  hashPassword,
  hashSaltedSha256,
  REFRESH_TOKEN_TTL_MS,
  signAccessToken,
  type AccessTokenClaims,
} from "../auth/crypto.js";
import { requireAuth } from "../auth/routes.js";
import type { ApiConfig } from "../config.js";
import type { MatchmakingCoordinator } from "../matchmaking/engine.js";
import { ensureRegionFlagsSeeded } from "../regions/routes.js";
import type { ServerState } from "../server.js";
import type { WsGateway } from "../ws/gateway.js";

const ALL_REGIONS: readonly RegionCode[] = [
  "EU",
  "NA-E",
  "NA-W",
  "ME",
  "SAM",
  "OCE",
];

function isDevMode(config: ApiConfig): boolean {
  return config.NODE_ENV !== "production";
}

function muFromDisplayElo(displayElo: number): number {
  return INITIAL_MU + (displayElo - 1000) / 40;
}

async function requireAdmin(
  req: FastifyRequest,
  reply: FastifyReply,
  config: ApiConfig
): Promise<AccessTokenClaims | null> {
  const claims = await requireAuth(req, reply, config);
  if (!claims) return null;
  if (claims.role !== "admin") {
    await reply.code(403).send({
      code: "ADMIN_REQUIRED",
      message: "Administrator privileges are required for this endpoint",
    });
    return null;
  }
  return claims;
}

async function writeAuditLog(
  db: DbClient,
  entry: {
    actorUserId: string;
    action: string;
    targetType: string;
    targetId: string;
    reason: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  await db.insert(auditLogs).values({
    actorUserId: entry.actorUserId,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    reason: entry.reason,
    metadata: entry.metadata ?? {},
  });
}

export function registerAdminRoutes(
  app: FastifyInstance,
  config: ApiConfig,
  db: DbClient | null,
  state: ServerState,
  wsGateway: WsGateway,
  coordinator: MatchmakingCoordinator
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
   * Local Development Only (404 in production):
   * Bootstraps or signs into the local admin account (`admin` / `AdminPass123!`)
   * so developers can immediately open `/admin` and generate test accounts.
   */
  app.post("/api/v1/admin/dev/bootstrap", async (req, reply) => {
    if (!isDevMode(config)) {
      return reply.code(404).send({
        code: "NOT_FOUND",
        message: "Dev bootstrap endpoint is disabled in production",
      });
    }

    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const defaultUsername = "admin";
    const defaultEmail = "admin@rlrc.local";
    const defaultPassword = "AdminPass123!";

    const existing = await activeDb
      .select()
      .from(users)
      .where(
        or(eq(users.username, defaultUsername), eq(users.email, defaultEmail))
      )
      .limit(1);

    let adminUser = existing[0];
    if (!adminUser) {
      const passwordHash = await hashPassword(defaultPassword);
      const [inserted] = await activeDb
        .insert(users)
        .values({
          username: defaultUsername,
          email: defaultEmail,
          emailVerifiedAt: new Date(),
          passwordHash,
          role: "admin",
          trustTier: 1,
          locale: "en-US",
        })
        .returning();
      adminUser = inserted;
    } else if (adminUser.role !== "admin") {
      const [promoted] = await activeDb
        .update(users)
        .set({ role: "admin", trustTier: 1, updatedAt: new Date() })
        .where(eq(users.id, adminUser.id))
        .returning();
      adminUser = promoted ?? adminUser;
    }

    if (!adminUser) {
      return reply.code(500).send({
        code: "BOOTSTRAP_FAILED",
        message: "Could not initialize local admin account",
      });
    }

    const refreshToken = generateOpaqueToken();
    await activeDb.insert(authSessions).values({
      userId: adminUser.id,
      refreshTokenHash: hashSaltedSha256(
        refreshToken,
        config.JWT_REFRESH_SECRET
      ),
      deviceLabel: "RLRC Web Ops Admin (Dev)",
      ipAddress: req.ip,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    });

    const accessToken = await signAccessToken(
      {
        sub: adminUser.id,
        role: "admin",
        username: adminUser.username,
      },
      config.JWT_ACCESS_SECRET
    );

    return {
      accessToken,
      refreshToken,
      expiresInSeconds: ACCESS_TOKEN_TTL_SECONDS,
      credentialsHint: {
        username: defaultUsername,
        email: defaultEmail,
        password: defaultPassword,
      },
      user: {
        id: adminUser.id,
        username: adminUser.username,
        email: adminUser.email,
        role: adminUser.role,
        trustTier: adminUser.trustTier,
      },
    };
  });

  /**
   * Returns live operational overview: stats, region flags, active/recent matches, and immutable audit logs.
   */
  app.get("/api/v1/admin/overview", async (req, reply) => {
    const claims = await requireAdmin(req, reply, config);
    if (!claims) return;

    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    await ensureRegionFlagsSeeded(activeDb);

    const now = new Date();
    const [
      userCountRows,
      activeBanRows,
      activeMatchCountRows,
      regionRows,
      recentMatches,
      recentAudits,
    ] = await Promise.all([
      activeDb.select({ count: sql<number>`count(*)::int` }).from(users),
      activeDb
        .select({ count: sql<number>`count(*)::int` })
        .from(bans)
        .where(
          and(
            isNull(bans.revokedAt),
            or(isNull(bans.expiresAt), gt(bans.expiresAt, now))
          )
        ),
      activeDb
        .select({ count: sql<number>`count(*)::int` })
        .from(matches)
        .where(
          inArray(matches.status, [
            "READY_CHECK",
            "LOBBY_ACTIVE",
            "IN_PROGRESS",
            "AWAITING_REPLAY",
          ])
        ),
      activeDb.select().from(regionFlags),
      activeDb
        .select()
        .from(matches)
        .orderBy(desc(matches.createdAt))
        .limit(20),
      activeDb
        .select({
          id: auditLogs.id,
          actorUserId: auditLogs.actorUserId,
          actorUsername: users.username,
          action: auditLogs.action,
          targetType: auditLogs.targetType,
          targetId: auditLogs.targetId,
          reason: auditLogs.reason,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .innerJoin(users, eq(auditLogs.actorUserId, users.id))
        .orderBy(desc(auditLogs.createdAt))
        .limit(25),
    ]);

    const matchIds = recentMatches.map((m) => m.id);
    const playerCountsByMatch = new Map<string, number>();
    if (matchIds.length > 0) {
      const mpRows = await activeDb
        .select({ matchId: matchPlayers.matchId })
        .from(matchPlayers)
        .where(inArray(matchPlayers.matchId, matchIds));
      for (const mp of mpRows) {
        playerCountsByMatch.set(
          mp.matchId,
          (playerCountsByMatch.get(mp.matchId) ?? 0) + 1
        );
      }
    }

    const queueCounts = coordinator.getQueueCounts();
    const queuedPlayers = queueCounts.reduce(
      (sum, c) => sum + c.playersInQueue,
      0
    );
    const queuedFor = (region: RegionCode, mode: "2v2" | "3v3") =>
      queueCounts.find((c) => c.region === region && c.mode === mode)
        ?.playersInQueue ?? 0;

    const regionMap = new Map(regionRows.map((r) => [r.region, r]));

    const matchDtos: AdminMatchSummaryDto[] = recentMatches.map((m) => ({
      id: m.id,
      region: m.region,
      mode: m.mode,
      status: m.status,
      arenaCode: m.arenaCode,
      playerCount: playerCountsByMatch.get(m.id) ?? 0,
      createdAt: m.createdAt.toISOString(),
    }));

    const auditDtos: AdminAuditLogDto[] = recentAudits.map((a) => ({
      id: a.id,
      actorUserId: a.actorUserId,
      actorUsername: a.actorUsername,
      action: a.action,
      targetType: a.targetType,
      targetId: a.targetId,
      reason: a.reason,
      createdAt: a.createdAt.toISOString(),
    }));

    return AdminOverviewResponseSchema.parse({
      maintenanceMode: state.maintenanceMode,
      devModeEnabled: isDevMode(config),
      stats: {
        totalUsers: userCountRows[0]?.count ?? 0,
        activeBans: activeBanRows[0]?.count ?? 0,
        activeMatches: activeMatchCountRows[0]?.count ?? 0,
        connectedSockets: wsGateway.getConnectedUserCount(),
        queuedPlayers,
      },
      regions: ALL_REGIONS.map((region) => {
        const row = regionMap.get(region);
        return {
          region,
          enabled: row?.enabled ?? LAUNCH_ACTIVE_REGIONS.includes(region),
          waitlistCount: row?.waitlistCount ?? 0,
          queued2v2: queuedFor(region, "2v2"),
          queued3v3: queuedFor(region, "3v3"),
        };
      }),
      matches: matchDtos,
      auditLogs: auditDtos,
    });
  });

  /**
   * Lists & searches users by username, email, SteamID64/EpicAccountId, or HWID hash.
   */
  app.get("/api/v1/admin/users", async (req, reply) => {
    const claims = await requireAdmin(req, reply, config);
    if (!claims) return;

    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const query = req.query as { q?: string } | undefined;
    const rawSearch = (query?.q ?? "").trim();

    let targetUserIds: string[] | null = null;
    if (rawSearch.length > 0) {
      const pattern = `%${rawSearch}%`;
      const [byUser, byAccount, byDevice] = await Promise.all([
        activeDb
          .select({ id: users.id })
          .from(users)
          .where(
            or(ilike(users.username, pattern), ilike(users.email, pattern))
          )
          .limit(50),
        activeDb
          .select({ userId: linkedAccounts.userId })
          .from(linkedAccounts)
          .where(
            or(
              ilike(linkedAccounts.providerUid, pattern),
              ilike(linkedAccounts.displayName, pattern)
            )
          )
          .limit(50),
        activeDb
          .select({ userId: deviceFingerprints.userId })
          .from(deviceFingerprints)
          .where(
            or(
              ilike(deviceFingerprints.hwidCompositeHash, pattern),
              ilike(deviceFingerprints.motherboardHash, pattern),
              ilike(deviceFingerprints.diskHash, pattern)
            )
          )
          .limit(50),
      ]);

      targetUserIds = [
        ...new Set([
          ...byUser.map((r) => r.id),
          ...byAccount.map((r) => r.userId),
          ...byDevice.map((r) => r.userId),
        ]),
      ];

      if (targetUserIds.length === 0) {
        return { users: [] };
      }
    }

    const userRows = targetUserIds
      ? await activeDb
          .select()
          .from(users)
          .where(inArray(users.id, targetUserIds))
          .orderBy(desc(users.createdAt))
          .limit(50)
      : await activeDb
          .select()
          .from(users)
          .orderBy(desc(users.createdAt))
          .limit(50);

    const ids = userRows.map((u) => u.id);
    if (ids.length === 0) return { users: [] };

    const seasonId = await coordinator.ensureActiveSeason(activeDb);
    const now = new Date();

    const [accountRows, ratingRows, banRows, deviceRows] = await Promise.all([
      activeDb
        .select()
        .from(linkedAccounts)
        .where(inArray(linkedAccounts.userId, ids)),
      activeDb
        .select()
        .from(playerRatings)
        .where(
          and(
            inArray(playerRatings.userId, ids),
            eq(playerRatings.seasonId, seasonId)
          )
        ),
      activeDb
        .select()
        .from(bans)
        .where(
          and(
            inArray(bans.userId, ids),
            isNull(bans.revokedAt),
            or(isNull(bans.expiresAt), gt(bans.expiresAt, now))
          )
        ),
      activeDb
        .select({
          userId: deviceFingerprints.userId,
          flagged: deviceFingerprints.flagged,
        })
        .from(deviceFingerprints)
        .where(inArray(deviceFingerprints.userId, ids)),
    ]);

    const summaries: AdminUserSummaryDto[] = userRows.map((u) => {
      const uAccounts = accountRows.filter((a) => a.userId === u.id);
      const uRatings = ratingRows.filter((r) => r.userId === u.id);
      const uBans = banRows.filter((b) => b.userId === u.id);
      const uDevices = deviceRows.filter((d) => d.userId === u.id);

      return {
        id: u.id,
        username: u.username,
        email: u.email,
        role: u.role,
        trustTier: (u.trustTier === 1 || u.trustTier === 2
          ? u.trustTier
          : 0) as TrustTier,
        presence: wsGateway.getUserPresence(u.id),
        createdAt: u.createdAt.toISOString(),
        linkedAccounts: uAccounts.map((a) => ({
          provider: a.provider,
          providerUid: a.providerUid,
          displayName: a.displayName,
          playtimeMinutesVerified: a.playtimeMinutesVerified,
        })),
        ratings: uRatings.map((r) => ({
          mode: r.mode,
          displayElo: r.displayElo,
          level: r.level,
          matchesPlayed: r.matchesPlayed,
          wins: r.wins,
          losses: r.losses,
        })),
        activeSanctions: uBans.map((b) => ({
          id: b.id,
          banType: b.banType,
          reason: b.reason,
          expiresAt: b.expiresAt ? b.expiresAt.toISOString() : null,
          createdAt: b.createdAt.toISOString(),
        })),
        deviceCount: uDevices.length,
        deviceFlagged: uDevices.some((d) => d.flagged),
      };
    });

    return { users: summaries };
  });

  /**
   * Local Development Only (404 in production):
   * Generates 1-10 ready-to-sign-in test users with linked Steam/Epic accounts & initial OpenSkill ratings.
   */
  app.post("/api/v1/admin/dev/test-users", async (req, reply) => {
    if (!isDevMode(config)) {
      return reply.code(404).send({
        code: "NOT_FOUND",
        message: "Test user generator is disabled in production",
      });
    }

    const claims = await requireAdmin(req, reply, config);
    if (!claims) return;

    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const parsed = AdminCreateTestUsersRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }

    const { count, prefix, password, provider, elo2v2, elo3v3, trustTier } =
      parsed.data;
    const seasonId = await coordinator.ensureActiveSeason(activeDb);
    const passwordHash = await hashPassword(password);
    const batchSuffix = randomBytes(2).toString("hex");
    const created: AdminCreatedTestUserDto[] = [];

    for (let i = 1; i <= count; i++) {
      const username = `${prefix}_${batchSuffix}_${i}`.slice(0, 32);
      const email = `${username.toLowerCase()}@rlrc.test`;

      const [userRow] = await activeDb
        .insert(users)
        .values({
          username,
          email,
          emailVerifiedAt: new Date(),
          passwordHash,
          role: "player",
          trustTier,
          locale: "en-US",
        })
        .returning();

      if (!userRow) continue;

      const providersToLink: Array<"steam" | "epic"> =
        provider === "both" ? ["steam", "epic"] : [provider];

      for (const prov of providersToLink) {
        const uid =
          prov === "steam"
            ? `7656119${Math.floor(1000000000 + Math.random() * 8999999999)}`
            : `epic_${randomBytes(8).toString("hex")}`;

        await activeDb.insert(linkedAccounts).values({
          userId: userRow.id,
          provider: prov,
          providerUid: uid,
          displayName: username,
          playtimeMinutesVerified: prov === "steam" ? 9000 : null,
        });
      }

      await activeDb.insert(playerRatings).values([
        {
          userId: userRow.id,
          seasonId,
          mode: "2v2",
          mu: muFromDisplayElo(elo2v2),
          sigma: INITIAL_SIGMA,
          displayElo: elo2v2,
          level: computeLevel(elo2v2),
        },
        {
          userId: userRow.id,
          seasonId,
          mode: "3v3",
          mu: muFromDisplayElo(elo3v3),
          sigma: INITIAL_SIGMA,
          displayElo: elo3v3,
          level: computeLevel(elo3v3),
        },
      ]);

      created.push({
        id: userRow.id,
        username,
        email,
        password,
        provider,
        elo2v2,
        elo3v3,
        trustTier,
      });
    }

    await writeAuditLog(activeDb, {
      actorUserId: claims.sub,
      action: "admin_create_test_users",
      targetType: "batch",
      targetId: batchSuffix,
      reason: `Generated ${created.length} local dev test user(s) with prefix '${prefix}'`,
      metadata: {
        count: created.length,
        provider,
        elo2v2,
        elo3v3,
      },
    });

    return reply.code(201).send({ users: created });
  });

  /**
   * Issues an account/HWID ban or cooldown with mandatory audit log reason.
   */
  app.post("/api/v1/admin/users/:userId/ban", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAdmin(req, reply, config);
    if (!claims) return;

    const params = req.params as { userId: string };
    const parsed = AdminBanUserRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }

    const [target] = await activeDb
      .select()
      .from(users)
      .where(eq(users.id, params.userId))
      .limit(1);
    if (!target) {
      return reply
        .code(404)
        .send({ code: "USER_NOT_FOUND", message: "User not found" });
    }

    const isPermanent =
      parsed.data.banType === "permanent_hwid_ban" ||
      parsed.data.banType === "ban_evasion";

    const expiresAt =
      isPermanent || !parsed.data.durationMinutes
        ? isPermanent
          ? null
          : new Date(Date.now() + 60 * 60_000)
        : new Date(Date.now() + parsed.data.durationMinutes * 60_000);

    let bannedHwidComponents: Record<string, string> = {};
    let bannedProviderUids: string[] = [];

    if (isPermanent) {
      const [latestDevice] = await activeDb
        .select()
        .from(deviceFingerprints)
        .where(eq(deviceFingerprints.userId, target.id))
        .orderBy(desc(deviceFingerprints.lastSeenAt))
        .limit(1);

      if (latestDevice) {
        bannedHwidComponents = {
          motherboard: latestDevice.motherboardHash,
          disk: latestDevice.diskHash,
          cpu: latestDevice.cpuHash,
          machine_guid: latestDevice.machineGuidHash,
          ...(latestDevice.tpmHash ? { tpm: latestDevice.tpmHash } : {}),
        };
      }

      const accs = await activeDb
        .select({ providerUid: linkedAccounts.providerUid })
        .from(linkedAccounts)
        .where(eq(linkedAccounts.userId, target.id));
      bannedProviderUids = accs.map((a) => a.providerUid);

      await activeDb
        .update(authSessions)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(authSessions.userId, target.id),
            isNull(authSessions.revokedAt)
          )
        );
    }

    const [ban] = await activeDb
      .insert(bans)
      .values({
        userId: target.id,
        banType: parsed.data.banType,
        reason: parsed.data.reason,
        bannedProviderUids,
        bannedPhoneHash: isPermanent ? target.phoneHash : null,
        bannedHwidComponents,
        issuedBy: claims.sub,
        expiresAt,
      })
      .returning();

    await writeAuditLog(activeDb, {
      actorUserId: claims.sub,
      action: "admin_issue_sanction",
      targetType: "user",
      targetId: target.id,
      reason: parsed.data.reason,
      metadata: {
        banId: ban?.id,
        banType: parsed.data.banType,
        expiresAt: expiresAt?.toISOString() ?? null,
      },
    });

    return reply.code(201).send({ ok: true, banId: ban?.id });
  });

  /**
   * Revokes all active sanctions/cooldowns for a user with mandatory audit log reason.
   */
  app.post("/api/v1/admin/users/:userId/unban", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAdmin(req, reply, config);
    if (!claims) return;

    const params = req.params as { userId: string };
    const parsed = AdminUnbanUserRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }

    const now = new Date();
    const updated = await activeDb
      .update(bans)
      .set({ revokedAt: now })
      .where(
        and(eq(bans.userId, params.userId), isNull(bans.revokedAt))
      )
      .returning({ id: bans.id });

    await writeAuditLog(activeDb, {
      actorUserId: claims.sub,
      action: "admin_revoke_sanctions",
      targetType: "user",
      targetId: params.userId,
      reason: parsed.data.reason,
      metadata: { revokedCount: updated.length },
    });

    return { ok: true, revokedCount: updated.length };
  });

  /**
   * Edits user profile, role, trustTier, optional password, and 2v2/3v3 OpenSkill Elo
   * with mandatory immutable audit log entry.
   */
  app.patch("/api/v1/admin/users/:userId", async (req, reply) => {
    const claims = await requireAdmin(req, reply, config);
    if (!claims) return;

    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const params = req.params as { userId: string };
    const parsed = AdminUpdateUserRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }

    const [target] = await activeDb
      .select()
      .from(users)
      .where(eq(users.id, params.userId))
      .limit(1);

    if (!target) {
      return reply
        .code(404)
        .send({ code: "USER_NOT_FOUND", message: "User not found" });
    }

    if (
      target.id === claims.sub &&
      parsed.data.role &&
      parsed.data.role !== "admin"
    ) {
      return reply.code(400).send({
        code: "CANNOT_DEMOTE_SELF",
        message: "You cannot remove your own administrator role",
      });
    }

    const userUpdates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (parsed.data.username !== undefined) {
      userUpdates.username = parsed.data.username;
    }
    if (parsed.data.email !== undefined) {
      userUpdates.email = parsed.data.email.toLowerCase();
    }
    if (parsed.data.role !== undefined) {
      userUpdates.role = parsed.data.role;
    }
    if (parsed.data.trustTier !== undefined) {
      userUpdates.trustTier = parsed.data.trustTier;
    }
    if (parsed.data.newPassword !== undefined) {
      userUpdates.passwordHash = await hashPassword(parsed.data.newPassword);
    }

    try {
      await activeDb
        .update(users)
        .set(userUpdates)
        .where(eq(users.id, target.id));
    } catch (err: unknown) {
      const pgCode = (err as { code?: string })?.code;
      if (pgCode === "23505") {
        return reply.code(409).send({
          code: "DUPLICATE_CREDENTIAL",
          message: "Username or email is already in use by another account",
        });
      }
      throw err;
    }

    const seasonId = await coordinator.ensureActiveSeason(activeDb);
    const modesToUpdate: Array<{ mode: "2v2" | "3v3"; elo: number }> = [];
    if (parsed.data.elo2v2 !== undefined) {
      modesToUpdate.push({ mode: "2v2", elo: parsed.data.elo2v2 });
    }
    if (parsed.data.elo3v3 !== undefined) {
      modesToUpdate.push({ mode: "3v3", elo: parsed.data.elo3v3 });
    }

    for (const entry of modesToUpdate) {
      const existing = await activeDb
        .select({ id: playerRatings.id })
        .from(playerRatings)
        .where(
          and(
            eq(playerRatings.userId, target.id),
            eq(playerRatings.seasonId, seasonId),
            eq(playerRatings.mode, entry.mode)
          )
        )
        .limit(1);

      const nextMu = muFromDisplayElo(entry.elo);
      const nextLevel = computeLevel(entry.elo);

      if (existing[0]) {
        await activeDb
          .update(playerRatings)
          .set({
            mu: nextMu,
            displayElo: entry.elo,
            level: nextLevel,
            updatedAt: new Date(),
          })
          .where(eq(playerRatings.id, existing[0].id));
      } else {
        await activeDb.insert(playerRatings).values({
          userId: target.id,
          seasonId,
          mode: entry.mode,
          mu: nextMu,
          sigma: INITIAL_SIGMA,
          displayElo: entry.elo,
          level: nextLevel,
        });
      }
    }

    await writeAuditLog(activeDb, {
      actorUserId: claims.sub,
      action: "admin_update_user",
      targetType: "user",
      targetId: target.id,
      reason: parsed.data.reason,
      metadata: {
        updatedFields: Object.keys(parsed.data).filter(
          (k) => k !== "reason" && k !== "newPassword"
        ),
        passwordReset: Boolean(parsed.data.newPassword),
      },
    });

    return { ok: true, userId: target.id };
  });

  /**
   * Deletes a user account (and cascades linked accounts, ratings, friendships, sessions)
   * with self-delete & immutable-audit-actor protection.
   */
  app.delete("/api/v1/admin/users/:userId", async (req, reply) => {
    const claims = await requireAdmin(req, reply, config);
    if (!claims) return;

    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const params = req.params as { userId: string };
    const query = req.query as { reason?: string } | undefined;
    const rawBody =
      req.body && typeof req.body === "object"
        ? (req.body as Record<string, unknown>)
        : {};
    const parsed = AdminDeleteUserRequestSchema.safeParse({
      reason:
        typeof rawBody["reason"] === "string"
          ? rawBody["reason"]
          : query?.reason ?? "Ops manual user deletion",
    });
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }

    if (params.userId === claims.sub) {
      return reply.code(400).send({
        code: "CANNOT_DELETE_SELF",
        message: "You cannot delete your own active administrator account",
      });
    }

    const [target] = await activeDb
      .select({ id: users.id, username: users.username, email: users.email })
      .from(users)
      .where(eq(users.id, params.userId))
      .limit(1);

    if (!target) {
      return reply
        .code(404)
        .send({ code: "USER_NOT_FOUND", message: "User not found" });
    }

    // Leave any active party/queue first
    await coordinator.leaveParty(target.id).catch(() => undefined);

    try {
      await activeDb.delete(users).where(eq(users.id, target.id));
    } catch (err: unknown) {
      const pgCode = (err as { code?: string })?.code;
      if (pgCode === "23503") {
        return reply.code(409).send({
          code: "CANNOT_DELETE_AUDITED_ACTOR",
          message:
            "This account has immutable audit log entries and cannot be hard-deleted.",
        });
      }
      throw err;
    }

    await writeAuditLog(activeDb, {
      actorUserId: claims.sub,
      action: "admin_delete_user",
      targetType: "user",
      targetId: target.id,
      reason: parsed.data.reason,
      metadata: {
        deletedUsername: target.username,
        deletedEmail: target.email,
      },
    });

    return { ok: true, deletedUserId: target.id };
  });

  /**
   * Toggles a region flag (`region_flags`) on or off with mandatory audit log reason.
   */
  app.patch("/api/v1/admin/regions/:region", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAdmin(req, reply, config);
    if (!claims) return;

    const params = req.params as { region?: string };
    const parsedRegion = RegionCodeSchema.safeParse(params.region);
    if (!parsedRegion.success) {
      return reply
        .code(400)
        .send({ code: "INVALID_REGION", message: "Unsupported region code" });
    }

    const parsed = AdminToggleRegionRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }

    await ensureRegionFlagsSeeded(activeDb);
    await activeDb
      .update(regionFlags)
      .set({
        enabled: parsed.data.enabled,
        updatedBy: claims.sub,
        updatedAt: new Date(),
      })
      .where(eq(regionFlags.region, parsedRegion.data));

    await writeAuditLog(activeDb, {
      actorUserId: claims.sub,
      action: "admin_toggle_region",
      targetType: "region",
      targetId: parsedRegion.data,
      reason: parsed.data.reason,
      metadata: { enabled: parsed.data.enabled },
    });

    return { ok: true, region: parsedRegion.data, enabled: parsed.data.enabled };
  });

  /**
   * Toggles maintenance mode live and broadcasts `maintenance_notice` over WS.
   */
  app.patch("/api/v1/admin/maintenance", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAdmin(req, reply, config);
    if (!claims) return;

    const parsed = AdminToggleMaintenanceRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }

    state.maintenanceMode = parsed.data.enabled;
    wsGateway.broadcastAll({
      type: "maintenance_notice",
      enabled: parsed.data.enabled,
      message: parsed.data.enabled
        ? `Maintenance enabled: ${parsed.data.reason}`
        : "Maintenance completed. Ranked queues are open.",
    });

    await writeAuditLog(activeDb, {
      actorUserId: claims.sub,
      action: "admin_toggle_maintenance",
      targetType: "system",
      targetId: "maintenance_mode",
      reason: parsed.data.reason,
      metadata: { enabled: parsed.data.enabled },
    });

    return { ok: true, maintenanceMode: state.maintenanceMode };
  });

  /**
   * Cancels or remakes a stuck match lobby with mandatory audit log reason.
   */
  app.post("/api/v1/admin/matches/:matchId/cancel", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAdmin(req, reply, config);
    if (!claims) return;

    const params = req.params as { matchId: string };
    const parsed = AdminCancelMatchRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }

    const [match] = await activeDb
      .select()
      .from(matches)
      .where(eq(matches.id, params.matchId))
      .limit(1);

    if (!match) {
      return reply
        .code(404)
        .send({ code: "MATCH_NOT_FOUND", message: "Match not found" });
    }

    await activeDb
      .update(matches)
      .set({ status: parsed.data.outcome, finishedAt: new Date() })
      .where(eq(matches.id, match.id));

    const participants = await activeDb
      .select({ userId: matchPlayers.userId })
      .from(matchPlayers)
      .where(eq(matchPlayers.matchId, match.id));

    for (const p of participants) {
      wsGateway.setUserActivityStatus(p.userId, null);
    }

    await writeAuditLog(activeDb, {
      actorUserId: claims.sub,
      action: "admin_cancel_match",
      targetType: "match",
      targetId: match.id,
      reason: parsed.data.reason,
      metadata: { outcome: parsed.data.outcome },
    });

    return { ok: true, matchId: match.id, status: parsed.data.outcome };
  });
}
