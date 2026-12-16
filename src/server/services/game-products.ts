import "server-only";
import { categoryOf, defaultCategory, isCategory, type Category } from "@/domain/game-products";
import type { AdminProduct } from "@/domain/game-admin";
import { q, q1, run, tolerateMissingTable, tx } from "@/server/db";

/**
 * Game providers as the back office manages them: the catalog sync (game-sync.ts) fills the rows; staff
 * switch providers on and off, choose their lobby tab, and set their logo and icon.
 */

export interface GameProductRow {
  product_id: string;
  name: string;
  grp: string;
  category: string | null;
  sort: number;
  enabled: number;
  available: number;
  games: number;
  synced_at: number | null;
  logo: string | null;
  icon: string | null;
}

export type GamePicture = "logo" | "icon";

/** Every provider in the order members see them; null before the game tables exist (migration 28). */
export function listGameProducts(): Promise<GameProductRow[] | null> {
  return tolerateMissingTable(
    () =>
      q<GameProductRow>(
        "SELECT product_id, name, grp, category, sort, enabled, available, games, synced_at, logo, icon FROM game_products ORDER BY sort, name",
      ),
    null,
  );
}

/** A row as the provider table shows it. */
export function adminProduct(r: GameProductRow): AdminProduct {
  const chosen = isCategory(r.category) ? r.category : null;
  return {
    id: r.product_id,
    name: r.name,
    category: categoryOf({ productId: r.product_id, grp: r.grp, category: r.category }),
    chosen,
    byDefault: isCategory(r.grp) ? r.grp : defaultCategory(r.product_id),
    enabled: Number(r.enabled) === 1,
    available: Number(r.available) === 1,
    games: Number(r.games),
    logo: r.logo,
    icon: r.icon,
  };
}

type Found = { status: "ok"; file: string | null } | { status: "notFound" } | { status: "notReady" };

/** `picture` is one of two column names, never anything a request sent. */
export function findGamePicture(productId: string, picture: GamePicture): Promise<Found> {
  const column = picture === "icon" ? "icon" : "logo";
  return tolerateMissingTable<Found>(async () => {
    const row = await q1<{ file: string | null }>(`SELECT ${column} AS file FROM game_products WHERE product_id = ?`, productId);
    return row ? { status: "ok", file: row.file } : { status: "notFound" };
  }, { status: "notReady" });
}

export async function writeGamePicture(productId: string, picture: GamePicture, file: string | null) {
  await run(`UPDATE game_products SET ${picture === "icon" ? "icon" : "logo"} = ? WHERE product_id = ?`, file, productId);
}

/** Switch many providers at once. Only offered ones that are not already so; returns their ids. */
export function setProductsEnabled(ids: string[], enabled: boolean): Promise<string[]> {
  const to = enabled ? 1 : 0;
  const marks = (n: number) => Array(n).fill("?").join(", ");
  return tx(async () => {
    const rows = await q<{ product_id: string }>(
      `SELECT product_id FROM game_products WHERE available = 1 AND enabled <> ? AND product_id IN (${marks(ids.length)}) FOR UPDATE`,
      to,
      ...ids,
    );
    const changed = rows.map((r) => r.product_id);
    if (changed.length) await run(`UPDATE game_products SET enabled = ? WHERE product_id IN (${marks(changed.length)})`, to, ...changed);
    return changed;
  });
}

/** Staff's choice of tab (null: back to the default). Returns the choice before, or undefined for no such provider. */
export async function setProductCategory(productId: string, category: Category | null): Promise<string | null | undefined> {
  return tx(async () => {
    const row = await q1<{ category: string | null }>("SELECT category FROM game_products WHERE product_id = ? FOR UPDATE", productId);
    if (!row) return undefined;
    await run("UPDATE game_products SET category = ? WHERE product_id = ?", category, productId);
    return row.category;
  });
}
