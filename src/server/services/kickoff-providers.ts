import "server-only";
import { categoryOf, defaultCategory, type Category } from "@/domain/kickoff-lobby";
import { q, q1, run } from "@/server/db";
import { removeImage } from "@/server/uploads";
import { audit } from "./audit";

/**
 * Staff's side of the member site's lobby: Kickoff's providers with the tab each shows in, its place,
 * whether members see it and its picture. Kickoff's own columns come from kickoff-catalog.
 */

export interface ProviderRow {
  lobbyId: number;
  name: string;
  kickoffType: string;
  /** the tab it shows in (staff's choice, else Kickoff's); null: no tab fits, members do not see it */
  category: Category | null;
  /** staff's choice of tab, null when Kickoff's is used */
  chosen: Category | null;
  /** the tab Kickoff's own data puts it in */
  byKickoff: Category | null;
  sort: number | null;
  position: number | null;
  hidden: boolean;
  maintenance: boolean;
  hasGames: boolean;
  gameCount: number;
  image: string | null;
  gone: boolean;
}

type Raw = {
  lobby_id: number;
  name: string;
  kickoff_type: string;
  type_code: number | null;
  category: string | null;
  sort: number | null;
  kickoff_position: number | null;
  hidden: number;
  maintenance: number;
  has_games: number;
  game_count: number;
  image: string | null;
  gone_at: number | null;
};

/** Every provider, in the order members see them within a tab. */
export async function providerRows(): Promise<ProviderRow[]> {
  const rows = await q<Raw>(
    `SELECT lobby_id, name, kickoff_type, type_code, category, sort, kickoff_position, hidden, maintenance, has_games, game_count, image, gone_at
     FROM kickoff_providers ORDER BY sort IS NULL, sort, kickoff_position IS NULL, kickoff_position, name`,
  );
  return rows.map((r) => {
    const at = { lobbyId: Number(r.lobby_id), typeCode: r.type_code === null ? null : Number(r.type_code) };
    const category = categoryOf({ ...at, category: r.category });
    return {
      lobbyId: Number(r.lobby_id),
      name: r.name,
      kickoffType: r.kickoff_type,
      category,
      chosen: r.category === null ? null : category,
      byKickoff: defaultCategory(at),
      sort: r.sort === null ? null : Number(r.sort),
      position: r.kickoff_position === null ? null : Number(r.kickoff_position),
      hidden: !!Number(r.hidden),
      maintenance: !!Number(r.maintenance),
      hasGames: !!Number(r.has_games),
      gameCount: Number(r.game_count),
      image: r.image,
      gone: r.gone_at !== null,
    };
  });
}

/** How much of Kickoff's catalog is copied, and when it was last refreshed. */
export async function catalogState(): Promise<{ providers: number; games: number; syncedAt: number | null }> {
  const [p, g] = await Promise.all([
    q1<{ n: number; at: number | null }>("SELECT COUNT(*) AS n, MAX(synced_at) AS at FROM kickoff_providers WHERE gone_at IS NULL"),
    q1<{ n: number }>("SELECT COUNT(*) AS n FROM kickoff_games"),
  ]);
  return { providers: Number(p?.n ?? 0), games: Number(g?.n ?? 0), syncedAt: p?.at === null || p?.at === undefined ? null : Number(p.at) };
}

/** Staff's choices for one provider. Returns false when there is no such provider. */
export async function saveProvider(lobbyId: number, input: { category: Category | null; sort: number | null; hidden: boolean }, actorId: number): Promise<boolean> {
  const changed = await run(
    "UPDATE kickoff_providers SET category = ?, sort = ?, hidden = ?, updated_at = ? WHERE lobby_id = ?",
    input.category,
    input.sort,
    input.hidden ? 1 : 0,
    Date.now(),
    lobbyId,
  );
  if (changed.changes === 0 && !(await q1("SELECT 1 FROM kickoff_providers WHERE lobby_id = ?", lobbyId))) return false;
  await audit(actorId, "lobby.provider", `provider:${lobbyId}`, input);
  return true;
}

/** A new picture for the provider (null takes it off); the old one is deleted. */
export async function setProviderImage(lobbyId: number, image: string | null, actorId: number): Promise<boolean> {
  const old = await q1<{ image: string | null }>("SELECT image FROM kickoff_providers WHERE lobby_id = ?", lobbyId);
  if (!old) return false;
  await run("UPDATE kickoff_providers SET image = ?, updated_at = ? WHERE lobby_id = ?", image, Date.now(), lobbyId);
  if (old.image && old.image !== image) await removeImage(old.image);
  await audit(actorId, "lobby.provider.image", `provider:${lobbyId}`, { image: image ? "set" : "removed" });
  return true;
}
