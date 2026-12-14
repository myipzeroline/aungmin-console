import "server-only";
import { searchKey } from "@/domain/kickoff-lobby";
import { q, run, tx, withLock } from "@/server/db";
import { newGamePassword, openPassword, sealPassword } from "@/server/game-secret";
import { gameList, isTakenError, kickoffConfig, listProviders, registerPlayer, type CatalogGame, type PlayerLogin } from "@/server/kickoff";
import { newPlayerName } from "./game-accounts";
import { getSetting, setSetting } from "./settings";

/**
 * Kickoff's catalog copied into kickoff_providers / kickoff_games, which the member site's lobby reads:
 * providers every few minutes (maintenance comes and goes), games every few hours. Staff's columns
 * (category, sort, hidden, image) are never touched here.
 *
 * Game lists need a player's lobby sign-in, so the back office keeps one player of its own for reading
 * them (setting `kickoffCatalog`, password sealed with GAME_SECRET_KEY under user id 0).
 */

const CATALOG_LOCK = "vittc-console:catalog";

/** Providers from Kickoff's public list: added or updated, and marked gone when Kickoff stops listing them. */
export async function syncProviders(now = Date.now()): Promise<number> {
  const list = await listProviders();
  // An empty answer is a fault on Kickoff's side, not every provider closing.
  if (list.length === 0) return 0;
  for (const p of list) {
    await run(
      `INSERT INTO kickoff_providers (lobby_id, name, type_code, kickoff_type, prefix, has_games, maintenance, kickoff_position, gone_at, synced_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), type_code = VALUES(type_code), kickoff_type = VALUES(kickoff_type), prefix = VALUES(prefix),
         has_games = VALUES(has_games), maintenance = VALUES(maintenance), kickoff_position = VALUES(kickoff_position), gone_at = NULL, synced_at = VALUES(synced_at)`,
      p.lobbyId,
      p.name.slice(0, 80),
      p.typeCode,
      p.kickoffType.slice(0, 40),
      p.prefix?.slice(0, 40) ?? null,
      p.hasGames ? 1 : 0,
      p.maintenance ? 1 : 0,
      p.position,
      now,
      now,
    );
  }
  await run(`UPDATE kickoff_providers SET gone_at = ? WHERE gone_at IS NULL AND lobby_id NOT IN (${list.map(() => "?").join(", ")})`, now, ...list.map((p) => p.lobbyId));
  return list.length;
}

/** The back office's own Kickoff player for reading game lists, registered the first time. */
export async function catalogPlayer(now = Date.now()): Promise<PlayerLogin> {
  const saved = await getSetting("kickoffCatalog");
  const kept = saved.username ? openPassword(0, saved.passwordEnc) : null;
  if (saved.username && kept) return { username: saved.username, password: kept };
  const cfg = kickoffConfig();
  if (!cfg) throw new Error("Kickoff is not configured");
  for (let attempt = 0; attempt < 3; attempt++) {
    const username = newPlayerName(cfg.agent);
    const password = newGamePassword();
    try {
      await registerPlayer({ username, password, firstName: "Catalog", lastName: "Reader", tel: "", accNo: "0000000000", accName: "Catalog Reader" });
    } catch (error) {
      if (isTakenError(error)) continue;
      throw error;
    }
    await setSetting("kickoffCatalog", { username, passwordEnc: sealPassword(0, password) }, now);
    return { username, password };
  }
  throw new Error("no free name for the catalog player");
}

/** One provider's games, one row per code (Kickoff's order kept), cut to the columns' sizes. */
function rowsOf(lobbyId: number, games: CatalogGame[], now: number): unknown[][] {
  const seen = new Set<string>();
  const rows: unknown[][] = [];
  for (const g of games) {
    const code = g.code.slice(0, 80);
    if (seen.has(code)) continue;
    seen.add(code);
    const name = g.name.slice(0, 160);
    const image = g.image && g.image.length <= 500 ? g.image : null;
    rows.push([lobbyId, code, name, `${searchKey(name)} ${searchKey(code)}`.slice(0, 255), image, g.kind?.slice(0, 40) ?? null, rows.length, now]);
  }
  return rows;
}

/** Every listed provider's games, replaced provider by provider. One back-office process at a time. */
export async function syncGames(now = Date.now()): Promise<{ providers: number; games: number; failed: number }> {
  const r = await withLock(CATALOG_LOCK, async () => {
    const providers = await q<{ lobby_id: number }>("SELECT lobby_id FROM kickoff_providers WHERE has_games = 1 AND gone_at IS NULL ORDER BY lobby_id");
    if (providers.length === 0) return { providers: 0, games: 0, failed: 0 };
    const player = await catalogPlayer(now);
    let games = 0;
    let done = 0;
    let failed = 0;
    for (const p of providers) {
      let list: CatalogGame[];
      try {
        list = await gameList(player, p.lobby_id);
      } catch (error) {
        failed++;
        console.error(`[catalog] games of provider ${p.lobby_id}:`, error instanceof Error ? error.message : error);
        continue;
      }
      const rows = rowsOf(p.lobby_id, list, now);
      await tx(async () => {
        await run("DELETE FROM kickoff_games WHERE lobby_id = ?", p.lobby_id);
        for (let i = 0; i < rows.length; i += 200) {
          const chunk = rows.slice(i, i + 200);
          await run(`INSERT INTO kickoff_games (lobby_id, code, name, search, image, kind, sort, synced_at) VALUES ${chunk.map(() => "(?, ?, ?, ?, ?, ?, ?, ?)").join(", ")}`, ...chunk.flat());
        }
        await run("UPDATE kickoff_providers SET game_count = ? WHERE lobby_id = ?", rows.length, p.lobby_id);
      });
      games += rows.length;
      done++;
    }
    return { providers: done, games, failed };
  });
  return r.ran ? r.value : { providers: 0, games: 0, failed: 0 };
}

/** Whether the games were never copied yet (a new install syncs them right away). */
export async function catalogEmpty(): Promise<boolean> {
  const rows = await q<{ n: number }>("SELECT COUNT(*) AS n FROM kickoff_games");
  return Number(rows[0]?.n ?? 0) === 0;
}
