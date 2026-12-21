import "server-only";
import { addDays, dayKey, dayStartMs, HOUR } from "@/core/rules/time";
import { q, q1, run, tolerateMissingTable, tx } from "@/server/db";
import { getSetting } from "./settings";
import { move } from "./wallet";

/**
 * What each member bet and what the house won per Bangkok day, summed from the games' own transactions
 * (game_txns: the member site writes them as AMB SuperAPI's seamless callbacks arrive), plus Pussy888's
 * and 918Kiss's daily reports (transfer_game_days, transfer-stats.ts), into game_daily_stats. A bet counts on the day it settled; a reward counts as paid out that day. Tips and
 * fishing transfers (adjustBalance) are not bets and count for nothing.
 *
 * game_daily_stats feeds the referral commission (a share of the referred members' bets), the weekly
 * cashback (a share of a week's net loss), VIP levels, the tournament, the dashboard and the reports.
 * The promotion turnover requirement is counted down by the member site the moment a stake is taken,
 * so counted_bets simply follows bets here.
 */

const SYNC_STATUS = "game_stats_sync";
/** How often the scheduler sums the days again. */
export const SYNC_EVERY = 5 * 60_000;

type Sum = { user_id: number; bets: number | string | null; taken: number | string | null; paid: number | string | null };

/** One Bangkok day summed again from game_txns; returns how many members played (had a settled bet). */
export async function sumGameDay(day: string, now = Date.now()): Promise<number> {
  const start = dayStartMs(day);
  const rows = await q<Sum>(
    `SELECT user_id,
            SUM(CASE WHEN kind = 'bet' THEN debited ELSE 0 END) AS bets,
            SUM(debited) AS taken,
            SUM(credited) AS paid
     FROM game_txns
     WHERE updated_at >= ? AND updated_at < ? AND status = 'SETTLED' AND kind IN ('bet', 'reward')
     GROUP BY user_id`,
    start,
    start + 24 * HOUR,
  );
  // Pussy888 and 918Kiss (transfer-stats.ts): the day's figures from their reports, added to AMB's.
  const transfer = await tolerateMissingTable(
    () =>
      q<{ user_id: number; bets: number | string | null; house: number | string | null }>(
        "SELECT user_id, SUM(bets) AS bets, SUM(house_win) AS house FROM transfer_game_days WHERE day_key = ? GROUP BY user_id",
        day,
      ),
    [],
  );
  const totals = new Map<number, { bets: number; house: number }>();
  for (const r of rows) totals.set(Number(r.user_id), { bets: Number(r.bets ?? 0), house: Number(r.taken ?? 0) - Number(r.paid ?? 0) });
  for (const t of transfer) {
    const had = totals.get(Number(t.user_id)) ?? { bets: 0, house: 0 };
    totals.set(Number(t.user_id), { bets: had.bets + Number(t.bets ?? 0), house: had.house + Number(t.house ?? 0) });
  }
  await tx(async () => {
    // A member whose settled bets were all voided or rolled back since: the day goes back to nothing.
    const ids = [...totals.keys()];
    await run(
      `UPDATE game_daily_stats SET synced_at = ?, bets = 0, house_win = 0, counted_bets = 0
       WHERE day_key = ? AND (bets <> 0 OR house_win <> 0)${ids.length ? " AND user_id NOT IN (?)" : ""}`,
      now,
      day,
      ...(ids.length ? [ids] : []),
    );
    for (const [userId, { bets, house }] of totals) {
      // synced_at first: it changes only when the figures do (the reports rebuild days by it).
      await run(
        `INSERT INTO game_daily_stats (day_key, user_id, bets, house_win, counted_bets, synced_at) VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE synced_at = IF(bets <> VALUES(bets) OR house_win <> VALUES(house_win), VALUES(synced_at), synced_at),
           bets = VALUES(bets), house_win = VALUES(house_win), counted_bets = VALUES(counted_bets)`,
        day,
        userId,
        bets,
        house,
        bets,
        now,
      );
    }
  });
  return [...totals.values()].filter((t) => t.bets > 0).length;
}

/**
 * Yesterday (settlements that arrived late) and today, summed again. Yesterday stays in the window all of
 * today, so it is final before its referral commission is paid (REFERRAL_DELAY).
 */
export async function syncGameStats(now = Date.now()): Promise<{ players: number; failed: number }> {
  const today = dayKey(now);
  const from = addDays(today, -1);
  const players = await tolerateMissingTable(async () => {
    let n = 0;
    for (const day of [from, today]) n = Math.max(n, await sumGameDay(day, now));
    return n;
  }, 0);
  await run(
    "INSERT INTO system_status (name, `value`, updated_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`), updated_at = VALUES(updated_at)",
    SYNC_STATUS,
    JSON.stringify({ players, failed: 0, from, to: today }),
    now,
  );
  return { players, failed: 0 };
}

export async function lastStatsSync(): Promise<{ at: number; players: number; failed: number } | null> {
  const row = await q1<{ value: string; updated_at: number }>("SELECT `value`, updated_at FROM system_status WHERE name = ?", SYNC_STATUS);
  if (!row) return null;
  try {
    const v = JSON.parse(row.value) as { players: number; failed: number };
    return { at: Number(row.updated_at), players: v.players, failed: v.failed };
  } catch {
    return null;
  }
}

/** A day's referral commission is paid this long after the day ends (late settlements are in by then). */
export const REFERRAL_DELAY = 6 * HOUR;

/**
 * Referral commission: the referrer earns rewards.aff1Bp of each referred member's bets, and the
 * referrer's referrer rewards.aff2Bp, into the referral wallet, once per finished day. A day's rows are
 * marked paid in the same transaction as the credit, so nothing is paid twice; rows found at a 0 rate
 * are marked too (a later rate change never pays old days).
 */
export async function payReferralCommission(now = Date.now()): Promise<number> {
  const { aff1Bp, aff2Bp } = await getSetting("rewards");
  const due = await q<{ day_key: string }>(
    "SELECT DISTINCT day_key FROM game_daily_stats WHERE aff_paid_at IS NULL AND day_key < ? ORDER BY day_key LIMIT 3",
    dayKey(now),
  );
  let paid = 0;
  for (const { day_key: day } of due) {
    if (dayStartMs(addDays(day, 1)) + REFERRAL_DELAY > now) break;
    const rows = await q<{ user_id: number; bets: number; upline1_id: number | null; upline2_id: number | null }>(
      `SELECT s.user_id, s.bets, u.upline1_id, u.upline2_id FROM game_daily_stats s JOIN users u ON u.id = s.user_id
       WHERE s.day_key = ? AND s.aff_paid_at IS NULL ORDER BY s.user_id LIMIT 2000`,
      day,
    );
    if (rows.length === 0) continue;
    const earn = new Map<number, number>();
    const add = (id: number | null, bets: number, bp: number) => {
      if (!id || bp <= 0) return;
      const x = Math.floor((bets * bp) / 10_000);
      if (x > 0) earn.set(id, (earn.get(id) ?? 0) + x);
    };
    for (const r of rows) {
      add(r.upline1_id, Number(r.bets), aff1Bp);
      add(r.upline2_id, Number(r.bets), aff2Bp);
    }
    await tx(async () => {
      const marked = await run(
        "UPDATE game_daily_stats SET aff_paid_at = ? WHERE day_key = ? AND aff_paid_at IS NULL AND user_id IN (?)",
        now,
        day,
        rows.map((r) => r.user_id),
      );
      if (marked.changes !== rows.length) throw new Error(`referral commission for ${day}: rows changed while paying`);
      const open = earn.size
        ? new Set((await q<{ id: number }>("SELECT id FROM users WHERE id IN (?) AND status <> 'closed'", [...earn.keys()])).map((u) => u.id))
        : new Set<number>();
      for (const [userId, amount] of earn) {
        if (!open.has(userId)) continue;
        await move(userId, "affiliate", amount, "aff_earn", { ref: `AFF${day}`, note: `ค่าแนะนำเพื่อนจากยอดเล่นวันที่ ${day}`, now });
        paid++;
      }
    });
  }
  return paid;
}

/** Bets counted for a member's turnover since a day (for the member page). */
export async function betsSince(userId: number, sinceDay: string): Promise<number> {
  const r = await q1<{ s: number | null }>("SELECT SUM(bets) AS s FROM game_daily_stats WHERE user_id = ? AND day_key >= ?", userId, sinceDay);
  return Number(r?.s ?? 0);
}
