import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Ambiguity-free (no 0/O/1/I)

function deriveRoomKey(secret: string): Buffer {
  return createHash("sha256")
    .update(`rlrc:room-credentials:v1:${secret}`, "utf8")
    .digest();
}

export function encryptRoomSecret(plaintext: string, secret: string): string {
  const key = deriveRoomKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${authTag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptRoomSecret(ciphertext: string, secret: string): string {
  const parts = ciphertext.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted room credential");
  }
  const [ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Incomplete encrypted room credential");
  }
  const key = deriveRoomKey(secret);
  const iv = Buffer.from(ivB64, "base64url");
  const authTag = Buffer.from(tagB64, "base64url");
  const data = Buffer.from(dataB64, "base64url");

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return decrypted.toString("utf8");
}

function randomAlphabetString(length: number): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    const idx = (bytes[i] ?? 0) % ROOM_CODE_ALPHABET.length;
    out += ROOM_CODE_ALPHABET[idx] ?? "A";
  }
  return out;
}

export function generatePartyInviteCode(): string {
  return randomAlphabetString(8);
}

export function generatePrivateMatchCredentials(): {
  roomName: string;
  roomPassword: string;
} {
  return {
    roomName: `RLRC${randomAlphabetString(6)}`,
    roomPassword: randomAlphabetString(8),
  };
}
