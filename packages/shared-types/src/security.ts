import { z } from "zod";

/**
 * 64-char lowercase/uppercase hex SHA-256 digest.
 * Raw hardware serials NEVER leave the client machine (KVKK/GDPR compliance).
 */
export const Sha256HexSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{64}$/, "Must be a 64-character SHA-256 hex digest")
  .transform((value) => value.toLowerCase());

export const HwidFingerprintPayloadSchema = z.object({
  motherboardHash: Sha256HexSchema,
  diskHash: Sha256HexSchema,
  cpuHash: Sha256HexSchema,
  machineGuidHash: Sha256HexSchema,
  tpmHash: Sha256HexSchema.nullable().optional(),
  hwidCompositeHash: Sha256HexSchema,
  tpmAvailable: z.boolean().default(false),
  collectorVersion: z.string().trim().max(32).default("v1"),
});
export type HwidFingerprintPayload = z.infer<typeof HwidFingerprintPayloadSchema>;

export const BanTypeSchema = z.enum([
  "queue_cooldown",
  "leaver_cooldown",
  "voice_chat_mute",
  "competitive_ban",
  "permanent_hwid_ban",
  "ban_evasion",
]);
export type BanType = z.infer<typeof BanTypeSchema>;

export const ActiveSanctionDtoSchema = z.object({
  id: z.string().uuid(),
  banType: BanTypeSchema,
  reason: z.string().min(1),
  expiresAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});
export type ActiveSanctionDto = z.infer<typeof ActiveSanctionDtoSchema>;

export const NetworkRiskLevelSchema = z.enum([
  "clean",
  "vpn_blocked",
  "datacenter_blocked",
  "shared_ip_review",
]);
export type NetworkRiskLevel = z.infer<typeof NetworkRiskLevelSchema>;

export const SecurityHeartbeatRequestSchema = z.object({
  hwid: HwidFingerprintPayloadSchema,
  deviceLabel: z.string().trim().max(120).optional(),
});
export type SecurityHeartbeatRequest = z.infer<
  typeof SecurityHeartbeatRequestSchema
>;

export const SecurityStatusResponseSchema = z.object({
  allowedToQueue: z.boolean(),
  permanentlyBanned: z.boolean(),
  activeSanctions: z.array(ActiveSanctionDtoSchema),
  deviceRegistered: z.boolean(),
  deviceFlagged: z.boolean(),
  networkRisk: NetworkRiskLevelSchema,
});
export type SecurityStatusResponse = z.infer<
  typeof SecurityStatusResponseSchema
>;

export const PenaltyTriggerSchema = z.enum([
  "ready_check_dodge",
  "no_show",
  "leaver_post_60s",
  "early_dc_remake",
  "wrong_mutator_host",
]);
export type PenaltyTrigger = z.infer<typeof PenaltyTriggerSchema>;

export const BAN_EVASION_MIN_MATCHING_COMPONENTS = 2;
