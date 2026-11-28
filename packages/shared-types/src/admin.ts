import { z } from "zod";
import { PresenceStatusSchema } from "./matchmaking.js";
import {
  AuthProviderSchema,
  GameModeSchema,
  MatchStatusSchema,
  RegionCodeSchema,
  TrustTierSchema,
  UserRoleSchema,
} from "./schemas.js";
import { ActiveSanctionDtoSchema, BanTypeSchema } from "./security.js";

export const AdminUserRatingDtoSchema = z.object({
  mode: GameModeSchema,
  displayElo: z.number().int(),
  level: z.number().int(),
  matchesPlayed: z.number().int(),
  wins: z.number().int(),
  losses: z.number().int(),
});
export type AdminUserRatingDto = z.infer<typeof AdminUserRatingDtoSchema>;

export const AdminUserSummaryDtoSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  email: z.string().email(),
  role: UserRoleSchema,
  trustTier: TrustTierSchema,
  presence: PresenceStatusSchema,
  createdAt: z.string().datetime(),
  linkedAccounts: z.array(
    z.object({
      provider: AuthProviderSchema,
      providerUid: z.string(),
      displayName: z.string().nullable(),
      playtimeMinutesVerified: z.number().int().nullable(),
    })
  ),
  ratings: z.array(AdminUserRatingDtoSchema),
  activeSanctions: z.array(ActiveSanctionDtoSchema),
  deviceCount: z.number().int().nonnegative(),
  deviceFlagged: z.boolean(),
});
export type AdminUserSummaryDto = z.infer<typeof AdminUserSummaryDtoSchema>;

export const AdminCreateTestUsersRequestSchema = z.object({
  count: z.coerce.number().int().min(1).max(10).default(4),
  prefix: z
    .string()
    .trim()
    .min(2)
    .max(16)
    .regex(/^[a-zA-Z0-9_]+$/)
    .default("pilot"),
  password: z.string().min(10).max(128).default("TestPass123!"),
  provider: z.enum(["steam", "epic", "both"]).default("steam"),
  elo2v2: z.coerce.number().int().min(100).max(3000).default(1000),
  elo3v3: z.coerce.number().int().min(100).max(3000).default(1000),
  trustTier: TrustTierSchema.default(1),
});
export type AdminCreateTestUsersRequest = z.infer<
  typeof AdminCreateTestUsersRequestSchema
>;

export const AdminCreatedTestUserDtoSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  email: z.string().email(),
  password: z.string(),
  provider: z.enum(["steam", "epic", "both"]),
  elo2v2: z.number().int(),
  elo3v3: z.number().int(),
  trustTier: TrustTierSchema,
});
export type AdminCreatedTestUserDto = z.infer<
  typeof AdminCreatedTestUserDtoSchema
>;

export const AdminBanUserRequestSchema = z.object({
  banType: BanTypeSchema,
  reason: z.string().trim().min(3).max(500),
  durationMinutes: z.coerce.number().int().min(1).max(525600).nullable().optional(),
});
export type AdminBanUserRequest = z.infer<typeof AdminBanUserRequestSchema>;

export const AdminUnbanUserRequestSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});
export type AdminUnbanUserRequest = z.infer<typeof AdminUnbanUserRequestSchema>;

export const AdminUpdateUserRequestSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  email: z.string().trim().email().max(255).optional(),
  role: UserRoleSchema.optional(),
  trustTier: TrustTierSchema.optional(),
  newPassword: z.string().min(10).max(128).optional(),
  elo2v2: z.coerce.number().int().min(100).max(3500).optional(),
  elo3v3: z.coerce.number().int().min(100).max(3500).optional(),
  reason: z.string().trim().min(3).max(500),
});
export type AdminUpdateUserRequest = z.infer<
  typeof AdminUpdateUserRequestSchema
>;

export const AdminDeleteUserRequestSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});
export type AdminDeleteUserRequest = z.infer<
  typeof AdminDeleteUserRequestSchema
>;

export const AdminToggleRegionRequestSchema = z.object({
  enabled: z.boolean(),
  reason: z.string().trim().min(3).max(500),
});
export type AdminToggleRegionRequest = z.infer<
  typeof AdminToggleRegionRequestSchema
>;

export const AdminToggleMaintenanceRequestSchema = z.object({
  enabled: z.boolean(),
  reason: z.string().trim().min(3).max(500),
});
export type AdminToggleMaintenanceRequest = z.infer<
  typeof AdminToggleMaintenanceRequestSchema
>;

export const AdminCancelMatchRequestSchema = z.object({
  outcome: z.enum(["CANCELLED", "REMAKE"]).default("CANCELLED"),
  reason: z.string().trim().min(3).max(500),
});
export type AdminCancelMatchRequest = z.infer<
  typeof AdminCancelMatchRequestSchema
>;

export const AdminAuditLogDtoSchema = z.object({
  id: z.string().uuid(),
  actorUserId: z.string().uuid(),
  actorUsername: z.string(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string(),
  reason: z.string(),
  createdAt: z.string().datetime(),
});
export type AdminAuditLogDto = z.infer<typeof AdminAuditLogDtoSchema>;

export const AdminMatchSummaryDtoSchema = z.object({
  id: z.string().uuid(),
  region: RegionCodeSchema,
  mode: GameModeSchema,
  status: MatchStatusSchema,
  arenaCode: z.string(),
  playerCount: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
});
export type AdminMatchSummaryDto = z.infer<typeof AdminMatchSummaryDtoSchema>;

export const AdminOverviewResponseSchema = z.object({
  maintenanceMode: z.boolean(),
  devModeEnabled: z.boolean(),
  stats: z.object({
    totalUsers: z.number().int().nonnegative(),
    activeBans: z.number().int().nonnegative(),
    activeMatches: z.number().int().nonnegative(),
    connectedSockets: z.number().int().nonnegative(),
    queuedPlayers: z.number().int().nonnegative(),
  }),
  regions: z.array(
    z.object({
      region: RegionCodeSchema,
      enabled: z.boolean(),
      waitlistCount: z.number().int().nonnegative(),
      queued2v2: z.number().int().nonnegative(),
      queued3v3: z.number().int().nonnegative(),
    })
  ),
  matches: z.array(AdminMatchSummaryDtoSchema),
  auditLogs: z.array(AdminAuditLogDtoSchema),
});
export type AdminOverviewResponse = z.infer<typeof AdminOverviewResponseSchema>;
