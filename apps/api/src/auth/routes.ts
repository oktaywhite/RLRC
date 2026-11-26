import {
  authSessions,
  linkedAccounts,
  users,
  type DbClient,
} from "@rlrc/db";
import {
  AuthSessionResponseSchema,
  AuthUserDtoSchema,
  LinkAccountRequestSchema,
  LoginRequestSchema,
  LogoutRequestSchema,
  RefreshRequestSchema,
  RegisterRequestSchema,
  SandboxOnboardRequestSchema,
  STEAM_MIN_PLAYTIME_MINUTES,
  VerifySmsRequestSchema,
  type AuthUserDto,
} from "@rlrc/shared-types";
import { and, eq, isNull, or } from "drizzle-orm";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { ApiConfig } from "../config.js";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  generateOpaqueToken,
  hashPassword,
  hashSaltedSha256,
  REFRESH_TOKEN_TTL_MS,
  signAccessToken,
  signOnboardingToken,
  verifyAccessToken,
  verifyOnboardingToken,
  verifyPassword,
  type AccessTokenClaims,
} from "./crypto.js";
import {
  buildEpicAuthorizeUrl,
  buildSteamOpenIdRedirectUrl,
  verifySmsCode,
  verifySteamOpenIdCallback,
  verifySteamPlaytime,
} from "./providers.js";
import {
  checkIdentityOrHwidBanned,
  getActiveUserSanctions,
  recordAndVerifyDeviceHwid,
} from "../security/hwid.js";
import {
  assessNetworkRisk,
  parseAsnList,
  parseCsvList,
} from "../security/network.js";

async function loadUserDto(
  db: DbClient,
  userId: string
): Promise<AuthUserDto | null> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) return null;

  const accounts = await db
    .select()
    .from(linkedAccounts)
    .where(eq(linkedAccounts.userId, userId));

  return AuthUserDtoSchema.parse({
    id: user.id,
    username: user.username,
    email: user.email,
    emailVerified: user.emailVerifiedAt !== null,
    role: user.role,
    trustTier: user.trustTier as 0 | 1 | 2,
    locale: user.locale === "tr-TR" ? "tr-TR" : "en-US",
    streamerMode: user.streamerMode,
    linkedAccounts: accounts.map((a) => ({
      id: a.id,
      provider: a.provider,
      providerUid: a.providerUid,
      displayName: a.displayName,
      playtimeMinutesVerified: a.playtimeMinutesVerified,
      linkedAt: a.linkedAt.toISOString(),
    })),
  });
}

async function issueSessionTokens(
  db: DbClient,
  config: ApiConfig,
  user: AuthUserDto,
  meta: { deviceLabel?: string; ipAddress?: string }
) {
  const accessToken = await signAccessToken(
    { sub: user.id, role: user.role, username: user.username },
    config.JWT_ACCESS_SECRET
  );
  const refreshToken = generateOpaqueToken();
  const refreshTokenHash = hashSaltedSha256(
    refreshToken,
    config.JWT_REFRESH_SECRET
  );

  await db.insert(authSessions).values({
    userId: user.id,
    refreshTokenHash,
    deviceLabel: meta.deviceLabel ?? null,
    ipAddress: meta.ipAddress ?? null,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  });

  return AuthSessionResponseSchema.parse({
    accessToken,
    refreshToken,
    expiresInSeconds: ACCESS_TOKEN_TTL_SECONDS,
    user,
  });
}

export async function requireAuth(
  req: FastifyRequest,
  reply: FastifyReply,
  config: ApiConfig
): Promise<AccessTokenClaims | null> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    await reply.code(401).send({
      code: "UNAUTHORIZED",
      message: "Missing Bearer access token",
    });
    return null;
  }

  const token = header.slice("Bearer ".length).trim();
  const claims = await verifyAccessToken(token, config.JWT_ACCESS_SECRET);
  if (!claims) {
    await reply.code(401).send({
      code: "INVALID_ACCESS_TOKEN",
      message: "Access token is invalid or expired",
    });
    return null;
  }

  return claims;
}

export function registerAuthRoutes(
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

  // --- Step 1: Steam OpenID Start & Callback ---
  app.get("/api/v1/auth/steam/start", async () => ({
    provider: "steam",
    redirectUrl: buildSteamOpenIdRedirectUrl(config),
    minPlaytimeMinutes: STEAM_MIN_PLAYTIME_MINUTES,
  }));

  app.get("/api/v1/auth/steam/callback", async (req, reply) => {
    const query = req.query as Record<string, string | undefined>;
    const verified = await verifySteamOpenIdCallback(query);
    if (!verified.ok) {
      return reply.code(400).send({
        code: verified.code,
        message: "Steam OpenID authentication failed",
      });
    }

    const playtime = await verifySteamPlaytime(
      verified.steamId64,
      config.STEAM_WEB_API_KEY
    );
    if (!playtime.ok) {
      return reply.code(403).send({
        code: playtime.code,
        playtimeMinutes: playtime.playtimeMinutes ?? 0,
        minPlaytimeMinutes: STEAM_MIN_PLAYTIME_MINUTES,
        message:
          playtime.code === "STEAM_PROFILE_PRIVATE"
            ? "Steam Game Details must be set to Public to verify 50h playtime"
            : "Minimum 50 hours (3000 minutes) playtime required",
      });
    }

    const onboardingToken = await signOnboardingToken(
      {
        provider: "steam",
        providerUid: verified.steamId64,
        displayName: `Steam_${verified.steamId64.slice(-6)}`,
        playtimeMinutesVerified: playtime.playtimeMinutes,
        requiresSms: false,
      },
      config.JWT_ACCESS_SECRET
    );

    return {
      provider: "steam",
      providerUid: verified.steamId64,
      playtimeMinutesVerified: playtime.playtimeMinutes,
      requiresSms: false,
      onboardingToken,
    };
  });

  // --- Step 1: Epic OAuth Start ---
  app.get("/api/v1/auth/epic/start", async () => {
    const state = generateOpaqueToken();
    return {
      provider: "epic",
      sandboxMode: config.EPIC_SANDBOX_MODE,
      requiresSms: true,
      redirectUrl: buildEpicAuthorizeUrl(config, state),
    };
  });

  // --- Local / Closed Beta Sandbox Onboard (Strictly disabled in production) ---
  app.post("/api/v1/auth/dev/sandbox-onboard", async (req, reply) => {
    if (config.NODE_ENV === "production" || !config.EPIC_SANDBOX_MODE) {
      return reply.code(404).send({ code: "NOT_FOUND" });
    }

    const parsed = SandboxOnboardRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      });
    }

    const { provider, providerUid, displayName, playtimeMinutes } = parsed.data;

    if (provider === "steam") {
      const minutes = playtimeMinutes ?? 0;
      if (minutes < STEAM_MIN_PLAYTIME_MINUTES) {
        return reply.code(403).send({
          code: "STEAM_PLAYTIME_INSUFFICIENT",
          playtimeMinutes: minutes,
          minPlaytimeMinutes: STEAM_MIN_PLAYTIME_MINUTES,
          message: "Steam registration requires at least 50 hours (3000 minutes) playtime",
        });
      }
    }

    const requiresSms = provider === "epic";
    const onboardingToken = await signOnboardingToken(
      {
        provider,
        providerUid,
        displayName,
        playtimeMinutesVerified: provider === "steam" ? (playtimeMinutes ?? 3000) : null,
        requiresSms,
      },
      config.JWT_ACCESS_SECRET
    );

    return {
      provider,
      providerUid,
      displayName,
      requiresSms,
      onboardingToken,
    };
  });

  // --- Step 2: Account Completion (Register) ---
  app.post("/api/v1/auth/register", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const parsed = RegisterRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      });
    }

    const onboarding = await verifyOnboardingToken(
      parsed.data.onboardingToken,
      config.JWT_ACCESS_SECRET
    );
    if (!onboarding) {
      return reply.code(401).send({
        code: "INVALID_ONBOARDING_TOKEN",
        message: "Platform verification token is invalid or expired",
      });
    }

    let phoneHash: string | null = null;
    let trustTier = 0;

    if (onboarding.requiresSms) {
      if (!parsed.data.phoneNumber || !parsed.data.smsCode) {
        return reply.code(400).send({
          code: "SMS_REQUIRED_FOR_EPIC",
          message: "Epic accounts require SMS verification during signup",
        });
      }
      const smsCheck = verifySmsCode(parsed.data.smsCode, config);
      if (!smsCheck.ok) {
        return reply.code(400).send({
          code: smsCheck.code,
          message: "Invalid SMS verification code",
        });
      }
      phoneHash = hashSaltedSha256(
        parsed.data.phoneNumber,
        config.PHONE_HASH_SALT
      );
      trustTier = 1;
    }

    const normalizedEmail = parsed.data.email.toLowerCase();

    // Network VPN / Datacenter entry guard (IP alone NEVER auto-bans)
    const registerNet = assessNetworkRisk({
      ipAddress: req.ip,
      blockedVpnCidrs: parseCsvList(config.BLOCKED_VPN_CIDRS),
      blockedDatacenterCidrs: parseCsvList(config.BLOCKED_DATACENTER_CIDRS),
      blockedAsns: parseAsnList(config.BLOCKED_DATACENTER_ASNS),
    });
    if (registerNet.blockEntry) {
      return reply.code(403).send({
        code: "VPN_OR_DATACENTER_BLOCKED",
        message:
          registerNet.reason ??
          "VPN or datacenter connections are blocked during registration",
      });
    }

    // Check banned phone hash, provider UID, and 2+ component HWID Ban Evasion before signup
    const banCheck = await checkIdentityOrHwidBanned(activeDb, config, {
      providerUid: onboarding.providerUid,
      phoneHash,
      hwid: parsed.data.hwid,
    });
    if (banCheck.blocked) {
      return reply.code(403).send({
        code: banCheck.code,
        message: banCheck.message,
      });
    }

    // Check uniqueness for username, email, phoneHash, and providerUid
    const existingProvider = await activeDb
      .select({ id: linkedAccounts.id })
      .from(linkedAccounts)
      .where(
        and(
          eq(linkedAccounts.provider, onboarding.provider),
          eq(linkedAccounts.providerUid, onboarding.providerUid)
        )
      )
      .limit(1);

    if (existingProvider.length > 0) {
      return reply.code(409).send({
        code: "PLATFORM_ACCOUNT_ALREADY_LINKED",
        message: "This Steam or Epic account is already linked to an existing user",
      });
    }

    const existingUser = await activeDb
      .select({ id: users.id })
      .from(users)
      .where(
        phoneHash
          ? or(
              eq(users.username, parsed.data.username),
              eq(users.email, normalizedEmail),
              eq(users.phoneHash, phoneHash)
            )
          : or(
              eq(users.username, parsed.data.username),
              eq(users.email, normalizedEmail)
            )
      )
      .limit(1);

    if (existingUser.length > 0) {
      return reply.code(409).send({
        code: "IDENTITY_CONFLICT",
        message: "Username, email, or phone number is already in use",
      });
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const createdUserId = await activeDb.transaction(async (tx) => {
      const [insertedUser] = await tx
        .insert(users)
        .values({
          username: parsed.data.username,
          email: normalizedEmail,
          passwordHash,
          trustTier,
          phoneHash,
          locale: parsed.data.locale,
        })
        .returning({ id: users.id });

      if (!insertedUser) {
        throw new Error("Failed to insert user");
      }

      await tx.insert(linkedAccounts).values({
        userId: insertedUser.id,
        provider: onboarding.provider,
        providerUid: onboarding.providerUid,
        displayName: onboarding.displayName,
        playtimeMinutesVerified: onboarding.playtimeMinutesVerified,
      });

      return insertedUser.id;
    });

    const userDto = await loadUserDto(activeDb, createdUserId);
    if (!userDto) {
      return reply.code(500).send({ code: "USER_LOAD_FAILED" });
    }

    if (parsed.data.hwid) {
      await recordAndVerifyDeviceHwid(
        activeDb,
        config,
        createdUserId,
        parsed.data.hwid
      );
    }

    const session = await issueSessionTokens(activeDb, config, userDto, {
      deviceLabel: parsed.data.deviceLabel,
      ipAddress: req.ip,
    });

    return reply.code(201).send(session);
  });

  // --- Login (Username or Email + Argon2id Password) ---
  app.post("/api/v1/auth/login", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const parsed = LoginRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      });
    }

    const identifier = parsed.data.identifier;
    const [found] = await activeDb
      .select()
      .from(users)
      .where(
        or(
          eq(users.username, identifier),
          eq(users.email, identifier.toLowerCase())
        )
      )
      .limit(1);

    if (!found) {
      return reply.code(401).send({
        code: "INVALID_CREDENTIALS",
        message: "Invalid username/email or password",
      });
    }

    const passwordOk = await verifyPassword(
      found.passwordHash,
      parsed.data.password
    );
    if (!passwordOk) {
      return reply.code(401).send({
        code: "INVALID_CREDENTIALS",
        message: "Invalid username/email or password",
      });
    }

    const userDto = await loadUserDto(activeDb, found.id);
    if (!userDto) {
      return reply.code(500).send({ code: "USER_LOAD_FAILED" });
    }

    const currentSanctions = await getActiveUserSanctions(activeDb, found.id);
    if (currentSanctions.permanentlyBanned) {
      return reply.code(403).send({
        code: "ACCOUNT_BANNED",
        message: "This account is permanently suspended",
      });
    }

    if (parsed.data.hwid) {
      const hwidCheck = await recordAndVerifyDeviceHwid(
        activeDb,
        config,
        found.id,
        parsed.data.hwid
      );
      if (hwidCheck.isBanEvasion) {
        return reply.code(403).send({
          code: "BAN_EVASION_DETECTED",
          matchedComponentCount: hwidCheck.matchedComponents.length,
          message:
            "Hardware ban evasion detected (2+ device components matched an active ban)",
        });
      }
    }

    return issueSessionTokens(activeDb, config, userDto, {
      deviceLabel: parsed.data.deviceLabel,
      ipAddress: req.ip,
    });
  });

  // --- Rotating Refresh Token (with Reuse Detection) ---
  app.post("/api/v1/auth/refresh", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const parsed = RefreshRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ code: "VALIDATION_ERROR" });
    }

    const tokenHash = hashSaltedSha256(
      parsed.data.refreshToken,
      config.JWT_REFRESH_SECRET
    );

    const [sessionRow] = await activeDb
      .select()
      .from(authSessions)
      .where(eq(authSessions.refreshTokenHash, tokenHash))
      .limit(1);

    if (!sessionRow) {
      return reply.code(401).send({ code: "INVALID_REFRESH_TOKEN" });
    }

    if (sessionRow.revokedAt !== null) {
      // Reuse detected: revoke all active sessions for this user
      await activeDb
        .update(authSessions)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(authSessions.userId, sessionRow.userId),
            isNull(authSessions.revokedAt)
          )
        );
      return reply.code(401).send({
        code: "REFRESH_TOKEN_REUSE_DETECTED",
        message: "Session invalidated for security; please sign in again",
      });
    }

    if (sessionRow.expiresAt.getTime() < Date.now()) {
      return reply.code(401).send({ code: "REFRESH_TOKEN_EXPIRED" });
    }

    const refreshSanctions = await getActiveUserSanctions(
      activeDb,
      sessionRow.userId
    );
    if (refreshSanctions.permanentlyBanned) {
      await activeDb
        .update(authSessions)
        .set({ revokedAt: new Date() })
        .where(eq(authSessions.id, sessionRow.id));
      return reply.code(403).send({
        code: "ACCOUNT_BANNED",
        message: "This account is permanently suspended",
      });
    }

    await activeDb
      .update(authSessions)
      .set({ revokedAt: new Date() })
      .where(eq(authSessions.id, sessionRow.id));

    const userDto = await loadUserDto(activeDb, sessionRow.userId);
    if (!userDto) {
      return reply.code(401).send({ code: "USER_NOT_FOUND" });
    }

    return issueSessionTokens(activeDb, config, userDto, {
      deviceLabel: sessionRow.deviceLabel ?? undefined,
      ipAddress: req.ip,
    });
  });

  // --- Logout ---
  app.post("/api/v1/auth/logout", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const parsed = LogoutRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ code: "VALIDATION_ERROR" });
    }

    const tokenHash = hashSaltedSha256(
      parsed.data.refreshToken,
      config.JWT_REFRESH_SECRET
    );

    await activeDb
      .update(authSessions)
      .set({ revokedAt: new Date() })
      .where(eq(authSessions.refreshTokenHash, tokenHash));

    return { ok: true };
  });

  // --- Current Authenticated User (/me) ---
  app.get("/api/v1/auth/me", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAuth(req, reply, config);
    if (!claims) return;

    const userDto = await loadUserDto(activeDb, claims.sub);
    if (!userDto) {
      return reply.code(404).send({ code: "USER_NOT_FOUND" });
    }
    return { user: userDto };
  });

  // --- Cross-Progression: Link Secondary Platform (1 Steam + 1 Epic) ---
  app.post("/api/v1/auth/link-account", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAuth(req, reply, config);
    if (!claims) return;

    const parsed = LinkAccountRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      });
    }

    const onboarding = await verifyOnboardingToken(
      parsed.data.onboardingToken,
      config.JWT_ACCESS_SECRET
    );
    if (!onboarding) {
      return reply.code(401).send({ code: "INVALID_ONBOARDING_TOKEN" });
    }

    const existingSameProvider = await activeDb
      .select({ id: linkedAccounts.id })
      .from(linkedAccounts)
      .where(
        and(
          eq(linkedAccounts.userId, claims.sub),
          eq(linkedAccounts.provider, onboarding.provider)
        )
      )
      .limit(1);

    if (existingSameProvider.length > 0) {
      return reply.code(409).send({
        code: "PROVIDER_ALREADY_LINKED_TO_USER",
        message: "You already have an account linked for this platform",
      });
    }

    const existingGlobalUid = await activeDb
      .select({ id: linkedAccounts.id })
      .from(linkedAccounts)
      .where(
        and(
          eq(linkedAccounts.provider, onboarding.provider),
          eq(linkedAccounts.providerUid, onboarding.providerUid)
        )
      )
      .limit(1);

    if (existingGlobalUid.length > 0) {
      return reply.code(409).send({
        code: "PLATFORM_ACCOUNT_ALREADY_LINKED",
        message: "This platform account is already linked to another user",
      });
    }

    await activeDb.insert(linkedAccounts).values({
      userId: claims.sub,
      provider: onboarding.provider,
      providerUid: onboarding.providerUid,
      displayName: onboarding.displayName,
      playtimeMinutesVerified: onboarding.playtimeMinutesVerified,
    });

    const userDto = await loadUserDto(activeDb, claims.sub);
    return { user: userDto };
  });

  // --- Tier 1 SMS Upgrade (Mock/Whitelist in Faz 1) ---
  app.post("/api/v1/auth/sms/verify", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAuth(req, reply, config);
    if (!claims) return;

    const parsed = VerifySmsRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      });
    }

    const smsCheck = verifySmsCode(parsed.data.smsCode, config);
    if (!smsCheck.ok) {
      return reply.code(400).send({
        code: smsCheck.code,
        message: "Invalid SMS verification code",
      });
    }

    const phoneHash = hashSaltedSha256(
      parsed.data.phoneNumber,
      config.PHONE_HASH_SALT
    );

    const existingPhone = await activeDb
      .select({ id: users.id })
      .from(users)
      .where(eq(users.phoneHash, phoneHash))
      .limit(1);

    if (existingPhone.length > 0 && existingPhone[0]?.id !== claims.sub) {
      return reply.code(409).send({
        code: "PHONE_ALREADY_USED",
        message: "This phone number is already associated with another account",
      });
    }

    await activeDb
      .update(users)
      .set({ phoneHash, trustTier: 1, updatedAt: new Date() })
      .where(eq(users.id, claims.sub));

    const userDto = await loadUserDto(activeDb, claims.sub);
    return { user: userDto };
  });
}
