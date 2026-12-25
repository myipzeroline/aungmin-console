import "server-only";
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, randomInt } from "node:crypto";

/**
 * GAME_SECRET_KEY: the master key the site's sealed secrets derive their own keys from (payment-gateway
 * keys in payments/secret.ts, the Telegram token in telegram-secret.ts, the revalidation token below, each
 * with its own HKDF label), and the passwords of members' Pussy888 and 918Kiss accounts (sealPassword).
 * The same value in the back office and the member site. Never change it once secrets are saved: they
 * could no longer be opened (genz kept vittc's value when its database was copied, and aungmin genz's, for that
 * reason; the labels below are aungmin's own, set before any member had a Pussy888 or 918Kiss account).
 *
 * Shared verbatim with the member site (../aungmin-app/src/server/game-secret.ts).
 */

/** The 32-byte key behind GAME_SECRET_KEY, or null when it is unset or too short. */
export function masterKey(): Buffer | null {
  const raw = process.env.GAME_SECRET_KEY?.trim();
  if (!raw) return null;
  // 64 hex characters are used as they are; anything else (at least 32 characters) is hashed.
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  return raw.length >= 32 ? createHash("sha256").update(raw).digest() : null;
}

export const gameSecretReady = () => masterKey() !== null;

/**
 * The bearer token the back office sends with the member site's /api/revalidate, so only it can make the
 * site drop its cached settings and content. Derived from the master key, so both apps hold it with no
 * setting of its own.
 */
export function revalidateToken(): string | null {
  const master = masterKey();
  return master ? Buffer.from(hkdfSync("sha256", master, Buffer.alloc(0), "aungmin/revalidate/v1", 32)).toString("hex") : null;
}

/* ---------- Pussy888 and 918Kiss passwords ---------- */

const IV = 12;
const TAG = 16;
/** The password's key, apart from the master key's other uses. */
const passwordKey = () => {
  const master = masterKey();
  return master ? Buffer.from(hkdfSync("sha256", master, Buffer.alloc(0), "aungmin/transfer-password/v1", 32)) : null;
};

/**
 * A member's Pussy888 or 918Kiss password, encrypted (AES-256-GCM) and bound to the member and the
 * product: a sealed value copied to another member or product does not open. The member signs in to the
 * game's app with it, so it is kept, never shown in a list, and opened only when asked for.
 */
export function sealPassword(product: string, userId: number, password: string): string {
  const k = passwordKey();
  if (!k) throw new Error("GAME_SECRET_KEY is not set (64 hex characters: openssl rand -hex 32)");
  const iv = randomBytes(IV);
  const cipher = createCipheriv("aes-256-gcm", k, iv).setAAD(Buffer.from(`transfer:${product}:${userId}`));
  const body = Buffer.concat([cipher.update(password, "utf8"), cipher.final()]);
  return `v1.${Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64")}`;
}

/** The password, or null when it cannot be read (no key, another key, another member or product, or tampered). */
export function openPassword(product: string, userId: number, sealed: string | null): string | null {
  const k = passwordKey();
  if (!k || !sealed?.startsWith("v1.")) return null;
  try {
    const bytes = Buffer.from(sealed.slice(3), "base64");
    const decipher = createDecipheriv("aes-256-gcm", k, bytes.subarray(0, IV), { authTagLength: TAG })
      .setAAD(Buffer.from(`transfer:${product}:${userId}`))
      .setAuthTag(bytes.subarray(IV, IV + TAG));
    return Buffer.concat([decipher.update(bytes.subarray(IV + TAG)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnpqrstuvwxyz";
const DIGIT = "23456789";

/**
 * A password for the game's app: 9 characters, upper and lower case letters and digits, nothing that
 * reads alike (0/O, 1/l/I), so a member can type it from the screen.
 */
export function newGamePassword(): string {
  const pick = (set: string) => set[randomInt(set.length)];
  return [pick(UPPER), pick(LOWER), pick(LOWER), ...Array.from({ length: 6 }, () => pick(DIGIT))].join("");
}
