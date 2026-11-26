import { z } from "zod";
import { AuthProviderSchema, TrustTierSchema, UserRoleSchema } from "./schemas.js";
import { HwidFingerprintPayloadSchema } from "./security.js";

export const STEAM_MIN_PLAYTIME_MINUTES = 3000; // 50 hours mandatory RL playtime

export const LinkedAccountDtoSchema = z.object({
  id: z.string().uuid(),
  provider: AuthProviderSchema,
  providerUid: z.string().min(1),
  displayName: z.string().nullable(),
  playtimeMinutesVerified: z.number().int().nullable(),
  linkedAt: z.string().datetime(),
});
export type LinkedAccountDto = z.infer<typeof LinkedAccountDtoSchema>;

export const AuthUserDtoSchema = z.object({
  id: z.string().uuid(),
  username: z.string().min(3).max(32),
  email: z.string().email(),
  emailVerified: z.boolean(),
  role: UserRoleSchema,
  trustTier: TrustTierSchema,
  locale: z.enum(["en-US", "tr-TR"]),
  streamerMode: z.boolean(),
  linkedAccounts: z.array(LinkedAccountDtoSchema),
});
export type AuthUserDto = z.infer<typeof AuthUserDtoSchema>;

export const AuthSessionResponseSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  expiresInSeconds: z.number().int().positive(),
  user: AuthUserDtoSchema,
});
export type AuthSessionResponse = z.infer<typeof AuthSessionResponseSchema>;

export const RegisterRequestSchema = z.object({
  onboardingToken: z.string().min(16),
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_-]+$/, "Username must be alphanumeric, _ or -"),
  email: z.string().trim().email().max(255),
  password: z.string().min(10).max(128),
  locale: z.enum(["en-US", "tr-TR"]).default("en-US"),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{7,14}$/, "Phone number must be E.164 format")
    .optional(),
  smsCode: z.string().trim().min(4).max(8).optional(),
  deviceLabel: z.string().trim().max(120).optional(),
  hwid: HwidFingerprintPayloadSchema.optional(),
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  identifier: z.string().trim().min(3).max(255),
  password: z.string().min(1).max(128),
  deviceLabel: z.string().trim().max(120).optional(),
  hwid: HwidFingerprintPayloadSchema.optional(),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RefreshRequestSchema = z.object({
  refreshToken: z.string().min(16),
});
export type RefreshRequest = z.infer<typeof RefreshRequestSchema>;

export const LogoutRequestSchema = z.object({
  refreshToken: z.string().min(16),
});
export type LogoutRequest = z.infer<typeof LogoutRequestSchema>;

export const LinkAccountRequestSchema = z.object({
  onboardingToken: z.string().min(16),
});
export type LinkAccountRequest = z.infer<typeof LinkAccountRequestSchema>;

export const VerifySmsRequestSchema = z.object({
  phoneNumber: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{7,14}$/, "Phone number must be E.164 format"),
  smsCode: z.string().trim().min(4).max(8),
});
export type VerifySmsRequest = z.infer<typeof VerifySmsRequestSchema>;

export const SandboxOnboardRequestSchema = z.object({
  provider: z.enum(["steam", "epic"]),
  providerUid: z.string().trim().min(3).max(128),
  displayName: z.string().trim().min(1).max(64),
  playtimeMinutes: z.number().int().min(0).optional(),
});
export type SandboxOnboardRequest = z.infer<typeof SandboxOnboardRequestSchema>;
