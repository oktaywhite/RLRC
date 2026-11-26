import { z } from "zod";

export const RegionCodeSchema = z.enum([
  "EU",
  "NA-E",
  "NA-W",
  "ME",
  "SAM",
  "OCE",
]);
export type RegionCode = z.infer<typeof RegionCodeSchema>;

export const LAUNCH_ACTIVE_REGIONS: readonly RegionCode[] = ["EU", "NA-E"] as const;

export const GameModeSchema = z.enum(["2v2", "3v3"]);
export type GameMode = z.infer<typeof GameModeSchema>;

export const PartySizeSchema = z.union([z.literal(1), z.literal(2)]);
export type PartySize = z.infer<typeof PartySizeSchema>;

export const UserRoleSchema = z.enum(["player", "mod", "senior_mod", "admin"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const TrustTierSchema = z.union([z.literal(0), z.literal(1), z.literal(2)]);
export type TrustTier = z.infer<typeof TrustTierSchema>;

export const AuthProviderSchema = z.enum(["steam", "epic", "discord"]);
export type AuthProvider = z.infer<typeof AuthProviderSchema>;

export const MatchStatusSchema = z.enum([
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
export type MatchStatus = z.infer<typeof MatchStatusSchema>;

export const ReplayVerificationStatusSchema = z.enum([
  "QUEUED",
  "PARSING",
  "VALID",
  "INVALID_MUTATOR",
  "INVALID_PLAYERS",
  "DUPLICATE_GUID",
  "FRAME_MISMATCH_FORGERY",
  "FAILED",
]);
export type ReplayVerificationStatus = z.infer<
  typeof ReplayVerificationStatusSchema
>;

export const AdSlotPlacementSchema = z.enum([
  "queue_wait_card",
  "sidebar_footer",
  "post_match_strip",
  "season_sponsor_badge",
]);
export type AdSlotPlacement = z.infer<typeof AdSlotPlacementSchema>;

export const HealthResponseSchema = z.object({
  status: z.enum(["ok", "degraded", "maintenance"]),
  service: z.string(),
  version: z.string(),
  timestamp: z.string().datetime(),
  maintenanceMode: z.boolean(),
  dependencies: z.object({
    redis: z.enum(["connected", "disconnected", "not_configured"]),
    database: z.enum(["connected", "disconnected", "not_configured"]),
  }),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const WsClientEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("ping"),
    ts: z.number().int(),
  }),
  z.object({
    type: z.literal("hydrate_request"),
  }),
]);
export type WsClientEvent = z.infer<typeof WsClientEventSchema>;

export const WsServerEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("pong"),
    ts: z.number().int(),
    serverTs: z.number().int(),
  }),
  z.object({
    type: z.literal("hydrated"),
    maintenanceMode: z.boolean(),
    activeRegions: z.array(RegionCodeSchema),
    queueState: z.enum(["idle", "queued", "ready_check", "in_lobby"]),
  }),
  z.object({
    type: z.literal("maintenance_notice"),
    enabled: z.boolean(),
    message: z.string(),
  }),
  z.object({
    type: z.literal("error"),
    code: z.string(),
    message: z.string(),
  }),
]);
export type WsServerEvent = z.infer<typeof WsServerEventSchema>;

export const ReplayVerifyJobSchema = z.object({
  jobId: z.string().uuid(),
  matchId: z.string().uuid(),
  uploaderUserId: z.string().uuid(),
  objectKey: z.string().min(1),
  expectedTeamBlueUids: z.array(z.string().min(1)),
  expectedTeamOrangeUids: z.array(z.string().min(1)),
  lobbyCreatedAt: z.string().datetime(),
});
export type ReplayVerifyJob = z.infer<typeof ReplayVerifyJobSchema>;
