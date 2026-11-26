import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { SignJWT, jwtVerify } from "jose";

const JWT_ISSUER = "rlrc-api";
const ACCESS_AUDIENCE = "rlrc-client";
const ONBOARDING_AUDIENCE = "rlrc-onboarding";

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const ONBOARDING_TOKEN_TTL_SECONDS = 10 * 60; // 10 minutes

export interface AccessTokenClaims {
  sub: string;
  role: "player" | "mod" | "senior_mod" | "admin";
  username: string;
}

export interface OnboardingTokenClaims {
  provider: "steam" | "epic";
  providerUid: string;
  displayName: string;
  playtimeMinutesVerified: number | null;
  requiresSms: boolean;
}

/**
 * Hashes user passwords exclusively with Argon2id (OWASP recommended baseline).
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  return hash(plainPassword, {
    algorithm: 2, // Argon2id
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(
  passwordHash: string,
  plainPassword: string
): Promise<boolean> {
  try {
    return await verify(passwordHash, plainPassword);
  } catch {
    return false;
  }
}

/**
 * Computes deterministic salted SHA-256 hex digest for phone numbers & refresh tokens.
 */
export function hashSaltedSha256(value: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${value}`, "utf8").digest("hex");
}

export function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

export function generateOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

function secretKey(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(
  claims: AccessTokenClaims,
  secret: string
): Promise<string> {
  return new SignJWT({
    role: claims.role,
    username: claims.username,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(claims.sub)
    .setIssuer(JWT_ISSUER)
    .setAudience(ACCESS_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(secretKey(secret));
}

export async function verifyAccessToken(
  token: string,
  secret: string
): Promise<AccessTokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(secret), {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: ACCESS_AUDIENCE,
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload["username"] !== "string" ||
      typeof payload["role"] !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      username: payload["username"],
      role: payload["role"] as AccessTokenClaims["role"],
    };
  } catch {
    return null;
  }
}

export async function signOnboardingToken(
  claims: OnboardingTokenClaims,
  secret: string
): Promise<string> {
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(JWT_ISSUER)
    .setAudience(ONBOARDING_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ONBOARDING_TOKEN_TTL_SECONDS}s`)
    .sign(secretKey(secret));
}

export async function verifyOnboardingToken(
  token: string,
  secret: string
): Promise<OnboardingTokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(secret), {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: ONBOARDING_AUDIENCE,
    });
    const provider = payload["provider"];
    const providerUid = payload["providerUid"];
    const displayName = payload["displayName"];
    const requiresSms = payload["requiresSms"];
    const playtime = payload["playtimeMinutesVerified"];

    if (
      (provider !== "steam" && provider !== "epic") ||
      typeof providerUid !== "string" ||
      typeof displayName !== "string" ||
      typeof requiresSms !== "boolean"
    ) {
      return null;
    }

    return {
      provider,
      providerUid,
      displayName,
      playtimeMinutesVerified: typeof playtime === "number" ? playtime : null,
      requiresSms,
    };
  } catch {
    return null;
  }
}
