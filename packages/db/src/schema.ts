import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// =============================================================================
// Enums
// =============================================================================

export const userRoleEnum = pgEnum("user_role", [
  "player",
  "mod",
  "senior_mod",
  "admin",
]);

export const authProviderEnum = pgEnum("auth_provider", [
  "steam",
  "epic",
  "discord",
]);

export const banTypeEnum = pgEnum("ban_type", [
  "queue_cooldown",
  "leaver_cooldown",
  "voice_chat_mute",
  "competitive_ban",
  "permanent_hwid_ban",
  "ban_evasion",
]);

export const regionCodeEnum = pgEnum("region_code", [
  "EU",
  "NA-E",
  "NA-W",
  "ME",
  "SAM",
  "OCE",
]);

export const gameModeEnum = pgEnum("game_mode", ["2v2", "3v3"]);

export const teamSideEnum = pgEnum("team_side", ["blue", "orange"]);

export const matchStatusEnum = pgEnum("match_status", [
  "READY_CHECK",
  "LOBBY_ACTIVE",
  "IN_PROGRESS",
  "AWAITING_REPLAY",
  "AWAITING_CONFIRMATION",
  "AUTO_VERIFIED",
  "CONFIRMED",
  "DISPUTED",
  "FORGERY_SUSPECTED",
  "REMAKE",
  "CANCELLED",
]);

export const replayStatusEnum = pgEnum("replay_status", [
  "QUEUED",
  "PARSING",
  "VALID",
  "INVALID_MUTATOR",
  "INVALID_PLAYERS",
  "DUPLICATE_GUID",
  "FRAME_MISMATCH_FORGERY",
  "FAILED",
]);

export const disputeStatusEnum = pgEnum("dispute_status", [
  "open",
  "under_review",
  "resolved_confirmed",
  "resolved_cancelled",
  "resolved_rollback",
]);

export const friendshipStatusEnum = pgEnum("friendship_status", [
  "pending",
  "accepted",
  "blocked",
]);

export const chatChannelEnum = pgEnum("chat_channel", ["team", "all"]);

export const pointLedgerTypeEnum = pgEnum("point_ledger_type", [
  "season_reward",
  "mission_claim",
  "store_redemption",
  "admin_adjustment",
]);

export const redemptionStatusEnum = pgEnum("redemption_status", [
  "pending",
  "approved",
  "fulfilled",
  "rejected",
]);

export const adSlotEnum = pgEnum("ad_slot", [
  "queue_wait_card",
  "sidebar_footer",
  "post_match_strip",
  "season_sponsor_badge",
]);

// =============================================================================
// 1. Identity, Auth, Cross-Progression & HWID/Ban Tables
// =============================================================================

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    username: varchar("username", { length: 32 }).notNull().unique(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    passwordHash: text("password_hash").notNull(), // Argon2id only
    totpSecretEnc: text("totp_secret_enc"),
    role: userRoleEnum("role").notNull().default("player"),
    trustTier: smallint("trust_tier").notNull().default(0), // 0, 1 (SMS), 2 (High-Value Prize)
    phoneHash: varchar("phone_hash", { length: 128 }).unique(), // Salted SHA-256
    premiumUntil: timestamp("premium_until", { withTimezone: true }),
    locale: varchar("locale", { length: 10 }).notNull().default("en-US"),
    streamerMode: boolean("streamer_mode").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("users_role_idx").on(table.role)]
);

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    refreshTokenHash: varchar("refresh_token_hash", { length: 128 }).notNull().unique(),
    deviceLabel: varchar("device_label", { length: 120 }),
    ipAddress: varchar("ip_address", { length: 64 }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("auth_sessions_user_idx").on(table.userId)]
);

/**
 * Cross-progression: a single RLRC user can link 1 Steam AND 1 Epic account.
 * Both (provider, providerUid) and (userId, provider) are globally unique.
 */
export const linkedAccounts = pgTable(
  "linked_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: authProviderEnum("provider").notNull(),
    providerUid: varchar("provider_uid", { length: 128 }).notNull(),
    displayName: varchar("display_name", { length: 128 }),
    playtimeMinutesVerified: integer("playtime_minutes_verified"),
    verifiedViaReplayAt: timestamp("verified_via_replay_at", { withTimezone: true }),
    linkedAt: timestamp("linked_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("linked_accounts_provider_uid_uq").on(table.provider, table.providerUid),
    uniqueIndex("linked_accounts_user_provider_uq").on(table.userId, table.provider),
  ]
);

/**
 * 5-component salted SHA-256 HWID/TPM hashes.
 * Ban Evasion triggers automatically only when >= 2 components match a banned device.
 */
export const deviceFingerprints = pgTable(
  "device_fingerprints",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    hwidCompositeHash: varchar("hwid_composite_hash", { length: 128 }).notNull(),
    motherboardHash: varchar("motherboard_hash", { length: 128 }).notNull(),
    diskHash: varchar("disk_hash", { length: 128 }).notNull(),
    cpuHash: varchar("cpu_hash", { length: 128 }).notNull(),
    machineGuidHash: varchar("machine_guid_hash", { length: 128 }).notNull(),
    tpmHash: varchar("tpm_hash", { length: 128 }),
    flagged: boolean("flagged").notNull().default(false),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("device_fp_user_idx").on(table.userId),
    index("device_fp_motherboard_idx").on(table.motherboardHash),
    index("device_fp_disk_idx").on(table.diskHash),
    index("device_fp_machine_guid_idx").on(table.machineGuidHash),
  ]
);

export const bans = pgTable(
  "bans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    banType: banTypeEnum("ban_type").notNull(),
    reason: text("reason").notNull(),
    bannedProviderUids: jsonb("banned_provider_uids").$type<string[]>().notNull().default([]),
    bannedPhoneHash: varchar("banned_phone_hash", { length: 128 }),
    bannedHwidComponents: jsonb("banned_hwid_components")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
    issuedBy: uuid("issued_by").references(() => users.id, { onDelete: "set null" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("bans_user_idx").on(table.userId)]
);

// =============================================================================
// 2. Social, Avoid & Lobby Chat
// =============================================================================

export const friendships = pgTable(
  "friendships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requesterId: uuid("requester_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    addresseeId: uuid("addressee_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: friendshipStatusEnum("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("friendships_pair_uq").on(table.requesterId, table.addresseeId),
  ]
);

export const avoidList = pgTable(
  "avoid_list",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    avoidedUserId: uuid("avoided_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("avoid_list_pair_uq").on(table.userId, table.avoidedUserId),
  ]
);

// =============================================================================
// 3. Regions, Seasons & OpenSkill Ratings
// =============================================================================

export const regionFlags = pgTable("region_flags", {
  region: regionCodeEnum("region").primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  waitlistCount: integer("waitlist_count").notNull().default(0),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const seasons = pgTable("seasons", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  prizePoolUsdCap: integer("prize_pool_usd_cap").notNull().default(15000), // Epic <= $15k guideline
  minMatchesForRewards: integer("min_matches_for_rewards").notNull().default(30),
  active: boolean("active").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const playerRatings = pgTable(
  "player_ratings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    mode: gameModeEnum("mode").notNull(),
    mu: doublePrecision("mu").notNull().default(25.0),
    sigma: doublePrecision("sigma").notNull().default(8.333333333333334),
    displayElo: integer("display_elo").notNull().default(1000),
    level: smallint("level").notNull().default(4),
    placementsPlayed: integer("placements_played").notNull().default(0),
    matchesPlayed: integer("matches_played").notNull().default(0),
    wins: integer("wins").notNull().default(0),
    losses: integer("losses").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("player_ratings_user_season_mode_uq").on(
      table.userId,
      table.seasonId,
      table.mode
    ),
    index("player_ratings_leaderboard_idx").on(
      table.seasonId,
      table.mode,
      table.displayElo
    ),
  ]
);

// =============================================================================
// 4. Matches, Players, Deep Replays & Disputes
// =============================================================================

export const matches = pgTable(
  "matches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "restrict" }),
    region: regionCodeEnum("region").notNull(),
    mode: gameModeEnum("mode").notNull(),
    status: matchStatusEnum("status").notNull().default("READY_CHECK"),
    hostUserId: uuid("host_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    arenaCode: varchar("arena_code", { length: 64 }).notNull(),
    roomNameEnc: text("room_name_enc").notNull(),
    roomPasswordEnc: text("room_password_enc").notNull(),
    matchGuid: varchar("match_guid", { length: 128 }).unique(), // Anti replay-attack
    blueScore: smallint("blue_score"),
    orangeScore: smallint("orange_score"),
    winnerSide: teamSideEnum("winner_side"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [index("matches_status_region_idx").on(table.status, table.region)]
);

export const matchPlayers = pgTable(
  "match_players",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    teamSide: teamSideEnum("team_side").notNull(),
    partyId: uuid("party_id"),
    eloBefore: integer("elo_before").notNull(),
    eloDelta: integer("elo_delta"),
    confirmedResult: boolean("confirmed_result").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("match_players_match_user_uq").on(table.matchId, table.userId)]
);

export const lobbyMessages = pgTable(
  "lobby_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    channel: chatChannelEnum("channel").notNull(),
    teamSide: teamSideEnum("team_side"),
    body: varchar("body", { length: 500 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("lobby_messages_match_idx").on(table.matchId, table.createdAt)]
);

export const matchReplays = pgTable(
  "match_replays",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    uploaderUserId: uuid("uploader_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    objectKey: text("object_key").notNull(),
    sha256: varchar("sha256", { length: 64 }).notNull(),
    parsedMatchGuid: varchar("parsed_match_guid", { length: 128 }),
    headerBlueScore: smallint("header_blue_score"),
    headerOrangeScore: smallint("header_orange_score"),
    frameBlueScore: smallint("frame_blue_score"),
    frameOrangeScore: smallint("frame_orange_score"),
    forgerySuspected: boolean("forgery_suspected").notNull().default(false),
    status: replayStatusEnum("status").notNull().default("QUEUED"),
    telemetryJson: jsonb("telemetry_json").$type<Record<string, unknown>>(),
    archivedForEvidence: boolean("archived_for_evidence").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
  },
  (table) => [index("match_replays_match_idx").on(table.matchId)]
);

export const disputes = pgTable(
  "disputes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    openedBy: uuid("opened_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    priority: smallint("priority").notNull().default(0), // Higher for Premium / Forgery
    reason: text("reason").notNull(),
    status: disputeStatusEnum("status").notNull().default("open"),
    assignedTo: uuid("assigned_to").references(() => users.id, { onDelete: "set null" }),
    resolutionNote: text("resolution_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [index("disputes_status_priority_idx").on(table.status, table.priority)]
);

// =============================================================================
// 5. Rewards, Missions, Voice Reports, Ads & Immutable Audit Logs
// =============================================================================

export const pointLedger = pgTable(
  "point_ledger",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    entryType: pointLedgerTypeEnum("entry_type").notNull(),
    delta: integer("delta").notNull(),
    referenceId: uuid("reference_id"),
    note: varchar("note", { length: 240 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("point_ledger_user_idx").on(table.userId)]
);

export const missions = pgTable("missions", {
  id: uuid("id").defaultRandom().primaryKey(),
  seasonId: uuid("season_id")
    .notNull()
    .references(() => seasons.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 64 }).notNull().unique(),
  titleKey: varchar("title_key", { length: 120 }).notNull(),
  targetCount: integer("target_count").notNull(),
  rewardPoints: integer("reward_points").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const rewardRedemptions = pgTable(
  "reward_redemptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemSku: varchar("item_sku", { length: 64 }).notNull(),
    pointsCost: integer("points_cost").notNull(),
    countryCode: varchar("country_code", { length: 4 }).notNull(), // OFAC filter
    status: redemptionStatusEnum("status").notNull().default("pending"),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("reward_redemptions_user_idx").on(table.userId)]
);

/**
 * Zero voice audio recording (KVKK/GDPR).
 * Tracks multi-match toxicity reports for automatic progressive voice_chat_mute.
 */
export const voiceReports = pgTable(
  "voice_reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reportedUserId: uuid("reported_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: varchar("category", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("voice_reports_unique_per_match_uq").on(
      table.matchId,
      table.reporterId,
      table.reportedUserId
    ),
    index("voice_reports_target_idx").on(table.reportedUserId),
  ]
);

/**
 * In-house lightweight desktop sponsor & house-ad campaigns (no Google AdSense in WebView).
 * Strictly excludes gambling, boosting, cheats, alcohol, tobacco, +18, crypto scams.
 */
export const adCampaigns = pgTable("ad_campaigns", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  slot: adSlotEnum("slot").notNull(),
  isHouseAd: boolean("is_house_ad").notNull().default(true),
  imageUrl: text("image_url").notNull(),
  targetUrl: text("target_url").notNull(),
  targetRegions: jsonb("target_regions").$type<string[]>().notNull().default(["EU", "NA-E"]),
  impressions: integer("impressions").notNull().default(0),
  clicks: integer("clicks").notNull().default(0),
  active: boolean("active").notNull().default(false),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Immutable audit trail for all Admin/Mod actions. Reason is strictly mandatory.
 */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: uuid("actor_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    action: varchar("action", { length: 96 }).notNull(),
    targetType: varchar("target_type", { length: 64 }).notNull(),
    targetId: varchar("target_id", { length: 128 }).notNull(),
    reason: text("reason").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("audit_logs_actor_idx").on(table.actorUserId),
    index("audit_logs_created_idx").on(table.createdAt),
  ]
);
