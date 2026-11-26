import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_HOST: z.string().default("0.0.0.0"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_CORS_ORIGINS: z
    .string()
    .default("http://localhost:3000,http://localhost:1420,tauri://localhost"),
  REDIS_URL: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default("dev-only-jwt-access-secret-change-in-prod"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default("dev-only-jwt-refresh-secret-change-in-prod"),
  PHONE_HASH_SALT: z
    .string()
    .min(8)
    .default("dev-only-phone-hash-salt-change-in-prod"),
  HWID_HASH_SALT: z
    .string()
    .min(8)
    .default("dev-only-hwid-hash-salt-change-in-prod"),
  BLOCKED_VPN_CIDRS: z.string().default(""),
  BLOCKED_DATACENTER_CIDRS: z.string().default(""),
  BLOCKED_DATACENTER_ASNS: z.string().default(""),
  STEAM_WEB_API_KEY: z.string().optional(),
  STEAM_OPENID_REALM: z.string().default("http://localhost:4000"),
  STEAM_OPENID_RETURN_URL: z
    .string()
    .default("http://localhost:4000/api/v1/auth/steam/callback"),
  EPIC_CLIENT_ID: z.string().optional(),
  EPIC_CLIENT_SECRET: z.string().optional(),
  EPIC_REDIRECT_URI: z
    .string()
    .default("http://localhost:4000/api/v1/auth/epic/callback"),
  EPIC_SANDBOX_MODE: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("noreply@rlrc.local"),
  SMS_PROVIDER: z.enum(["mock", "twilio"]).default("mock"),
  SMS_MOCK_WHITELIST_CODE: z.string().default("000000"),
});

export type ApiConfig = z.infer<typeof EnvSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  return EnvSchema.parse(env);
}
