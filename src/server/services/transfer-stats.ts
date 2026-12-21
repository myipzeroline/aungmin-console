import "server-only";
import { addDays, dayKey } from "@/core/rules/time";
import { q, q1, run } from "@/server/db";
import { playerDays, playerTotals, PRODUCT_NAME, reportsReady, transferReady, TRANSFER_PRODUCTS, type TransferProduct } from "@/server/transfer-api";
import { saveTransferDays } from "./transfer-games";

/**
 * What members bet on Pussy888 and 918Kiss and what the house won, per day, copied from the games'
 * reports into transfer_game_days. The day's AMB figures are then summed again with them
 * (game-stats.ts), so VIP levels, the weekly cashback, referral commission, the tournament, missions and
 * the reports count these games like any other. Bets also come off the promotion turnover requirement
 * here (saveTransferDays), since these games play outside AMB's callbacks.
 *
 * The games group their reports by their own calendar day. The Pussy888 agent is shared with another
 * site, so only this site's accounts are read.
 */

const SYNC_STATUS = "transfer_stats_sync";
/** How often the scheduler reads the reports. */
export const TRANSFER_SYNC_EVERY = 5 * 60_000;

export type ProductSync = { players: number; failed: number; error?: string };

/** Every account of this site that played yesterday or today on one product, read day by day. */
async function syncProduct(product: TransferProduct, now: number): Promise<ProductSync> {
  const today = dayKey(now);
  const from = addDays(today, -1);
  const played = await playerTotals(product, from, today);
  const names = [...new Set(played.map((p) => p.username))];
  const accounts = names.length
    ? await q<{ user_id: number; username: string }>("SELECT user_id, username FROM transfer_accounts WHERE product = ? AND username IN (?)", product, names)
    : [];
  let failed = 0;
  let next = 0;
  // A few at a time: one report call per member.
  const worker = async () => {
    while (next < accounts.length) {
      const a = accounts[next++];
      try {
        await saveTransferDays(Number(a.user_id), product, await playerDays(product, a.username, from, today), now);
      } catch (error) {
        failed++;
        console.error(`[transfer-stats] ${PRODUCT_NAME[product]} ${a.username}:`, error instanceof Error ? error.message : error);
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return { players: accounts.length, failed };
}

/** Both products (a product not configured is skipped); the outcome is kept for the back office's page. */
export async function syncTransferStats(now = Date.now()): Promise<Partial<Record<TransferProduct, ProductSync>>> {
  const out: Partial<Record<TransferProduct, ProductSync>> = {};
  for (const product of TRANSFER_PRODUCTS) {
    if (!transferReady(product)) continue;
    if (!reportsReady(product)) {
      out[product] = { players: 0, failed: 0, error: "no report address" };
      continue;
    }
    try {
      out[product] = await syncProduct(product, now);
    } catch (error) {
      out[product] = { players: 0, failed: 0, error: error instanceof Error ? error.message.slice(0, 200) : "failed" };
    }
  }
  await run(
    "INSERT INTO system_status (name, `value`, updated_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`), updated_at = VALUES(updated_at)",
    SYNC_STATUS,
    JSON.stringify(out),
    now,
  );
  return out;
}

export async function lastTransferSync(): Promise<{ at: number; products: Partial<Record<TransferProduct, ProductSync>> } | null> {
  const row = await q1<{ value: string; updated_at: number }>("SELECT `value`, updated_at FROM system_status WHERE name = ?", SYNC_STATUS);
  if (!row) return null;
  try {
    return { at: Number(row.updated_at), products: JSON.parse(row.value) as Partial<Record<TransferProduct, ProductSync>> };
  } catch {
    return null;
  }
}
