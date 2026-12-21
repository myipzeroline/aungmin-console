import "server-only";
import { createHash, hkdfSync } from "node:crypto";

/**
 * GAME_SECRET_KEY: the master key the site's sealed secrets derive their own keys from (payment-gateway
 * keys in payments/secret.ts, the Telegram token in telegram-secret.ts, the revalidation token below, each
 * with its own HKDF label).
 * The same value in the back office and the member site. Never change it once secrets are saved: they
 * could no longer be opened (genz kept vittc's value when its database was copied, for that reason).
 *
 * Shared verbatim with the member site (../genz-app/src/server/game-secret.ts).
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
  return master ? Buffer.from(hkdfSync("sha256", master, Buffer.alloc(0), "genz/revalidate/v1", 32)).toString("hex") : null;
}
