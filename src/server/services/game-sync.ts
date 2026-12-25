import "server-only";
import { defaultCategory, defaultSort, productName, searchKey } from "@/domain/game-products";
import { AmbError, ambGames, ambProducts, ambReady, type AmbGame } from "@/server/amb";
import { invalidate } from "@/server/cache";
import { insertMany, json, q, q1, run, tolerateMissingColumn, tolerateMissingTable, tx, withLock } from "@/server/db";
import { audit } from "./audit";

/**
 * The game catalog, pulled from the aggregator (AMB SuperAPI) into game_products and game_catalog, which
 * the member site's lobby reads. Staff's columns (category, sort, logo, icon) are never touched here; a
 * product the aggregator stops offering is marked unavailable, not deleted. The on/off switch is staff's
 * too, but for one rule: a provider whose games cannot be fetched is switched off, and the sync that gets
 * them switches it back on, unless staff have switched it since (auto_off_at, followResults).
 */

const nameOf = (g: AmbGame) => (g.name || g.locale?.en || g.locale?.EN || g.locale?.th || g.locale?.TH || g.code).slice(0, 160);
const namesOf = (g: AmbGame) => {
  const l = g.locale ?? {};
  const pick = (k: string) => (typeof l[k] === "string" ? l[k] : typeof l[k.toUpperCase()] === "string" ? l[k.toUpperCase()] : undefined);
  const out = { th: pick("th"), en: pick("en"), cn: pick("cn") };
  return out.th || out.en || out.cn ? json.str(out) : null;
};

/** The system_status row holding when the catalog was last asked for. */
const ATTEMPT = "games_sync";

/** Replace one product's games with what the aggregator lists now. */
async function storeGames(productId: string, games: AmbGame[], now: number) {
  const category = defaultCategory(productId, games[0]?.type ?? games[0]?.category);
  await tx(async () => {
    await run("DELETE FROM game_catalog WHERE product_id = ?", productId);
    const seen = new Set<string>();
    const rows = games
      .filter((g) => !seen.has(g.code) && seen.add(g.code))
      .map((g, i) => {
        const name = nameOf(g);
        return [
          productId,
          g.code,
          name,
          namesOf(g),
          (g.type ?? g.category ?? "").slice(0, 30) || null,
          typeof g.img === "string" && /^https:\/\//.test(g.img) ? g.img.slice(0, 500) : null,
          Number.isInteger(g.rank) ? g.rank! : i + 1,
          searchKey(`${name} ${g.code}`).slice(0, 255),
        ];
      });
    if (rows.length) await insertMany("game_catalog", ["product_id", "code", "name", "names", "type", "img", "rank_no", "search"], rows);
    // synced_at means "its games arrived": a failed product stays unsynced.
    await run("UPDATE game_products SET games = ?, grp = ?, synced_at = ? WHERE product_id = ?", rows.length, category, now, productId);
  });
}

export interface SyncResult {
  products: number;
  games: number;
  failed: string[];
  /** this server's address, when AMB refused it for every product that failed */
  refusedIp: string | null;
  /** providers switched off now, as their games could not be fetched */
  closed: string[];
  /** providers an earlier sync switched off, back on now that their games arrived */
  reopened: string[];
  /** so many products failed that it looked like an outage: none was switched off */
  held: boolean;
}

/** More than half the products failing points at the connection or the aggregator, not at each provider. */
export const looksLikeOutage = (failed: number, products: number) => failed * 2 > products;

export interface SwitchState {
  product_id: string;
  enabled: number;
  auto_off_at: number | null;
}

/**
 * What the sync switches by itself: off, the providers still on whose games could not be fetched; back on,
 * those it switched off (auto_off_at) whose games arrived. One staff switched off carries no auto_off_at,
 * so it is never switched on here.
 */
export function switchesAfterSync(rows: readonly SwitchState[], failed: readonly string[], arrived: readonly string[]) {
  const off = new Set(failed);
  const on = new Set(arrived);
  return {
    closed: rows.filter((r) => off.has(r.product_id) && Number(r.enabled) === 1).map((r) => r.product_id),
    reopened: rows.filter((r) => on.has(r.product_id) && Number(r.enabled) !== 1 && r.auto_off_at !== null).map((r) => r.product_id),
  };
}

const marks = (n: number) => Array(n).fill("?").join(", ");

/** Make the switches switchesAfterSync names, each in the audit log by the system. */
async function followResults(failed: string[], arrived: string[], now: number): Promise<{ closed: string[]; reopened: string[] }> {
  const ids = [...failed, ...arrived];
  if (ids.length === 0) return { closed: [], reopened: [] };
  return tx(async () => {
    const rows = await q<SwitchState>(
      `SELECT product_id, enabled, auto_off_at FROM game_products WHERE product_id IN (${marks(ids.length)}) FOR UPDATE`,
      ...ids,
    );
    const { closed, reopened } = switchesAfterSync(rows, failed, arrived);
    if (closed.length) await run(`UPDATE game_products SET enabled = 0, auto_off_at = ? WHERE product_id IN (${marks(closed.length)})`, now, ...closed);
    if (reopened.length) await run(`UPDATE game_products SET enabled = 1, auto_off_at = NULL WHERE product_id IN (${marks(reopened.length)})`, ...reopened);
    for (const id of closed) await audit(null, "games.product", `product:${id}`, { enabled: false, auto: "syncFailed" }, now);
    for (const id of reopened) await audit(null, "games.product", `product:${id}`, { enabled: true, auto: "synced" }, now);
    return { closed, reopened };
  });
}

/**
 * Pull the products and games this agent may offer. Products staff switched off stay off; those whose games
 * cannot be fetched are switched off until a sync gets them (followResults).
 */
export async function syncCatalog(now = Date.now()): Promise<SyncResult> {
  // Written before calling out, so a sync that fails is also remembered (and by every instance).
  await run(
    "INSERT INTO system_status (name, `value`, updated_at) VALUES (?, '', ?) ON DUPLICATE KEY UPDATE updated_at = VALUES(updated_at)",
    ATTEMPT,
    now,
  );
  const ids = await ambProducts();
  // An empty list would switch every product off: treat it as a failed answer.
  if (ids.length === 0) throw new AmbError("AMB returned no products");
  for (const id of ids) {
    await run(
      `INSERT INTO game_products (product_id, name, grp, sort, available) VALUES (?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE name = VALUES(name), available = 1`,
      id,
      productName(id).slice(0, 80),
      defaultCategory(id),
      defaultSort(id),
    );
  }
  await run(`UPDATE game_products SET available = 0 WHERE product_id NOT IN (${ids.map(() => "?").join(", ")})`, ...ids);
  const failed: string[] = [];
  /** failed on the aggregator's side: not this server's address refused, nor this database */
  const closable: string[] = [];
  /** came with games */
  const arrived: string[] = [];
  const refused = new Set<string | null>();
  let games = 0;
  for (let i = 0; i < ids.length; i += 4) {
    await Promise.all(
      ids.slice(i, i + 4).map(async (id) => {
        try {
          const list = await ambGames(id);
          await storeGames(id, list, now);
          games += list.length;
          if (list.length > 0) arrived.push(id);
        } catch (error) {
          failed.push(id);
          refused.add(error instanceof AmbError ? error.refusedIp : null);
          if (error instanceof AmbError && !error.refusedIp) closable.push(id);
          console.error("[games] catalog sync failed for", id, error instanceof Error ? error.message : error);
        }
      }),
    );
  }
  const held = looksLikeOutage(failed.length, ids.length);
  if (held) console.warn(`[games] ${failed.length} of ${ids.length} products failed, which looks like an outage: none switched off`);
  try {
    // Before migration 37 there is nowhere to mark what the sync switched off: it switches nothing.
    const { closed, reopened } = await tolerateMissingColumn(() => followResults(held ? [] : closable, arrived, now), { closed: [], reopened: [] });
    const only = refused.size === 1 ? [...refused][0] : null;
    return { products: ids.length, games, failed, refusedIp: only ?? null, closed, reopened, held };
  } finally {
    invalidate("games:");
  }
}

/** One sync at a time across every instance. */
export const runSync = (now = Date.now()) => withLock("aungmin-console:games-sync", () => syncCatalog(now));

const EVERY = 24 * 60 * 60_000;
/** While no sync succeeds, the scheduler leaves this long between attempts (the button is not held back). */
const RETRY_EVERY = 60 * 60_000;
const CHECK_EVERY = 10 * 60_000;
export const syncDue = (last: number | null, now: number, tried: number | null = null) =>
  (last === null || now - last >= EVERY) && (tried === null || now - tried >= RETRY_EVERY);

const state = ((globalThis as unknown as { __aungminGameSync?: { checked: number } }).__aungminGameSync ??= { checked: 0 });

/** The scheduler's daily refresh (and the first copy on a new install). Never throws. */
export async function syncIfDue(now = Date.now()) {
  if (!ambReady() || now - state.checked < CHECK_EVERY) return;
  state.checked = now;
  try {
    const row = await tolerateMissingTable(() => q1<{ t: number | null }>("SELECT MAX(synced_at) AS t FROM game_products"), null);
    if (row === null) return;
    const attempt = await q1<{ updated_at: number }>("SELECT updated_at FROM system_status WHERE name = ?", ATTEMPT);
    if (!syncDue(row?.t ? Number(row.t) : null, now, attempt ? Number(attempt.updated_at) : null)) return;
    await runSync(now);
  } catch (error) {
    console.error("[scheduler] game catalog sync failed:", error instanceof Error ? error.message : error);
  }
}
