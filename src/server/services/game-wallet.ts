import "server-only";
import { compactUuid, uuidv7 } from "@/domain/uuid";
import { q, q1, run, tx } from "@/server/db";
import { GAME_STEP, history, movable, playerInfo, transfer, type HistoryEntry, type TransferOutcome } from "@/server/kickoff";
import { move } from "./wallet";

/**
 * The member's credit lives in their Kickoff player. Money arriving in the website wallet
 * (`users.balance`) is pushed into the game; a withdrawal or a deduction pulls credit back out first.
 * One credit is one baht; only whole baht move (GAME_STEP), so up to 99 satang can stay behind in the
 * website wallet, where withdrawals take from first.
 *
 * Every transfer is a `game_transfers` row written before Kickoff is called, under our own order id
 * (Kickoff's transfer takes none):
 *  - push: the website balance is taken (ledger `game_in`, negative) in the same transaction as the row,
 *    so the money is always somewhere. If Kickoff refuses, it is put back (`game_in`, positive).
 *  - pull: nothing moves here until Kickoff says it took the credit; then `game_out` (positive) and
 *    whatever the pull was for (the withdrawal) are written together.
 * An answer that never came ("unknown", or a row left "pending" by a crash) is settled later by
 * `reconcileTransfers` when the transfer turns up in the player's Kickoff history (`matchTransfer`);
 * one that does not turn up is left for staff (`settleTransfer`), never undone by guessing.
 *
 * Shared with the member site (../vittc-app/src/server/game-wallet.ts): no back-office imports.
 */

export interface TransferRow {
  id: number;
  order_id: string;
  user_id: number;
  username: string;
  amount: number;
  reason: string;
  status: "pending" | "done" | "failed" | "unknown" | "returned";
  code: number | null;
  message: string | null;
  game_balance: number | null;
  ref: string | null;
  actor_id: number | null;
  checks: number;
  provider_ref: string | null;
  created_at: number;
  updated_at: number;
  finished_at: number | null;
}

export type TransferReason = "sweep" | "deposit" | "refund" | "reward" | "adjust" | "withdraw";

/** Our own id for a transfer: a UUID version 7 (time first, so they sort by when they were made), 32 characters. */
export const newOrderId = () => compactUuid(uuidv7());

/** A pending row younger than this may still be waiting for Kickoff's answer. */
export const PENDING_GRACE = 90_000;
/** A transfer not found in the history this long goes to staff. */
export const NOT_FOUND_AFTER = 10 * 60_000;
/** After a refused push, the sweep leaves the member alone this long. */
export const FAILED_BACKOFF = 10 * 60_000;
/** A history row counts for a transfer from this long before it was sent… */
export const MATCH_BEFORE = 2 * 60_000;
/** …to this long after. */
export const MATCH_AFTER = 10 * 60_000;

const clip = (s: string | null | undefined, n: number) => (s ? s.slice(0, n) : null);

async function activeAccount(userId: number) {
  return q1<{ username: string; status: string }>("SELECT username, status FROM game_accounts WHERE user_id = ? AND status = 'active'", userId);
}

export type PushOutcome =
  | { status: "none" }
  | { status: "done"; amount: number }
  | { status: "failed"; amount: number; reason: string; message: string }
  | { status: "unknown"; amount: number };

/**
 * Push the member's website balance into their Kickoff credit (all of it that makes whole baht).
 * "none" when there is nothing to push, no active game account, or the member is not active.
 */
export async function pushToGame(
  userId: number,
  { reason = "sweep", actorId = null, ref = null, now = Date.now() }: { reason?: TransferReason; actorId?: number | null; ip?: string | null; ref?: string | null; now?: number } = {},
): Promise<PushOutcome> {
  const account = await activeAccount(userId);
  if (!account) return { status: "none" };
  const reserved = await tx(async () => {
    const u = await q1<{ balance: number; status: string; role: string }>("SELECT balance, status, role FROM users WHERE id = ? FOR UPDATE", userId);
    if (!u || u.role !== "member" || u.status !== "active") return null;
    const amount = movable(Number(u.balance));
    if (amount <= 0) return null;
    const orderId = newOrderId();
    const id = (
      await run(
        `INSERT INTO game_transfers (order_id, user_id, username, amount, reason, status, ref, actor_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
        orderId,
        userId,
        account.username,
        amount,
        reason,
        clip(ref, 40),
        actorId,
        now,
        now,
      )
    ).lastId;
    await move(userId, "balance", -amount, "game_in", { ref: orderId, note: "เติมเครดิตเข้าเกม", now, actorId });
    return { id, orderId, amount };
  });
  if (!reserved) return { status: "none" };
  const outcome = await transfer(account.username, "deposit", reserved.amount);
  return settlePush(reserved.id, outcome, Date.now());
}

async function settlePush(id: number, outcome: TransferOutcome, now: number): Promise<PushOutcome> {
  const row = (await q1<TransferRow>("SELECT * FROM game_transfers WHERE id = ?", id))!;
  const amount = Number(row.amount);
  if (outcome.status === "done") {
    await run("UPDATE game_transfers SET status = 'done', updated_at = ?, finished_at = ? WHERE id = ? AND status IN ('pending','unknown')", now, now, id);
    return { status: "done", amount };
  }
  if (outcome.status === "failed") {
    await returnPush(row, now, outcome.message);
    return { status: "failed", amount, reason: outcome.reason, message: outcome.message };
  }
  await run("UPDATE game_transfers SET status = 'unknown', message = ?, updated_at = ? WHERE id = ? AND status = 'pending'", clip(outcome.message, 255), now, id);
  return { status: "unknown", amount };
}

/** A push Kickoff did not apply: the money goes back to the website wallet. */
async function returnPush(row: TransferRow, now: number, message: string | null): Promise<boolean> {
  return tx(async () => {
    const changed = await run(
      "UPDATE game_transfers SET status = 'returned', message = ?, updated_at = ?, finished_at = ? WHERE id = ? AND status IN ('pending','unknown')",
      clip(message, 255),
      now,
      now,
      row.id,
    );
    if (changed.changes === 1) {
      await move(row.user_id, "balance", Number(row.amount), "game_in", { ref: row.order_id, note: "คืนเครดิต: เติมเข้าเกมไม่สำเร็จ", now });
    }
    return changed.changes === 1;
  });
}

export type PullOutcome =
  | { status: "done"; orderId: string }
  | { status: "failed"; reason: "insufficient" | "rejected" | "none"; message: string }
  | { status: "unknown"; orderId: string };

/**
 * Take `amount` satang (whole baht) of credit out of the member's Kickoff player. When Kickoff confirms,
 * the credit lands in the website wallet (`game_out`) and `then` runs in the same transaction (it should
 * spend it, e.g. record the withdrawal). If `then` throws, the credit is still recorded as taken out,
 * stays in the website wallet (the sweep moves it back into the game), and the error reaches the caller.
 */
export async function pullFromGame(
  userId: number,
  amount: number,
  { reason, ref = null, actorId = null }: { reason: TransferReason; ref?: string | null; actorId?: number | null; ip?: string | null },
  then: (orderId: string) => Promise<void> = async () => {},
): Promise<PullOutcome> {
  if (!Number.isInteger(amount) || amount <= 0) throw new RangeError("amount must be a positive whole number of satang");
  if (amount % GAME_STEP !== 0) throw new RangeError(`amount must be a multiple of ${GAME_STEP} satang (whole baht)`);
  const account = await activeAccount(userId);
  if (!account) return { status: "failed", reason: "none", message: "no active game account" };
  const now = Date.now();
  const orderId = newOrderId();
  const id = (
    await run(
      `INSERT INTO game_transfers (order_id, user_id, username, amount, reason, status, ref, actor_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
      orderId,
      userId,
      account.username,
      -amount,
      reason,
      clip(ref, 40),
      actorId,
      now,
      now,
    )
  ).lastId;
  const outcome = await transfer(account.username, "withdraw", amount);
  const at = Date.now();
  if (outcome.status === "failed") {
    await run("UPDATE game_transfers SET status = 'failed', message = ?, updated_at = ?, finished_at = ? WHERE id = ? AND status = 'pending'", clip(outcome.message, 255), at, at, id);
    return { status: "failed", reason: outcome.reason, message: outcome.message };
  }
  if (outcome.status === "unknown") {
    await run("UPDATE game_transfers SET status = 'unknown', message = ?, updated_at = ? WHERE id = ? AND status = 'pending'", clip(outcome.message, 255), at, id);
    return { status: "unknown", orderId };
  }
  const record = async () => {
    const changed = await run("UPDATE game_transfers SET status = 'done', updated_at = ?, finished_at = ? WHERE id = ? AND status = 'pending'", at, at, id);
    if (changed.changes === 1) await move(userId, "balance", amount, "game_out", { ref: orderId, note: "ดึงเครดิตออกจากเกม", now: at, actorId });
    return changed.changes === 1;
  };
  try {
    await tx(async () => {
      if (!(await record())) throw new Error("transfer already settled");
      await then(orderId);
    });
  } catch (error) {
    // The credit did leave the game: keep it in the website wallet so nothing is lost.
    await tx(record).catch(() => {});
    throw error;
  }
  return { status: "done", orderId };
}

/**
 * The history row that is this transfer: same kind (a push is a deposit, a pull a withdrawal), same
 * amount, from MATCH_BEFORE before it was sent to MATCH_AFTER after, not claimed by another transfer
 * (`used`). The earliest wins.
 */
export function matchTransfer(row: { amount: number; created_at: number }, entries: HistoryEntry[], used: ReadonlySet<string>): HistoryEntry | null {
  const amount = Number(row.amount);
  const type = amount > 0 ? "deposit" : "withdraw";
  const from = Number(row.created_at) - MATCH_BEFORE;
  const to = Number(row.created_at) + MATCH_AFTER;
  let best: HistoryEntry | null = null;
  for (const e of entries) {
    if (e.type !== type || e.amount !== Math.abs(amount) || e.at < from || e.at > to || used.has(e.ref)) continue;
    if (!best || e.at < best.at) best = e;
  }
  return best;
}

export type SettleDecision = { kind: "applied"; ref: string } | { kind: "wait" } | { kind: "staff" };

/**
 * What the reconcile does with a transfer whose answer never came, from the player's Kickoff history
 * (`entries`, null when it could not be read): found means applied. Anything else waits, and once the
 * transfer is NOT_FOUND_AFTER old goes to staff (`settleTransfer`). It is never undone by itself:
 * Kickoff's history format and time zone are unconfirmed, so an absence is no proof, and undoing a push
 * Kickoff did apply would pay the member twice (a pull, lose the member's credit).
 */
export function settleDecision(row: { amount: number; created_at: number }, entries: HistoryEntry[] | null, used: ReadonlySet<string>, now: number): SettleDecision {
  const found = entries && matchTransfer(row, entries, used);
  if (found) return { kind: "applied", ref: found.ref };
  return now - Number(row.created_at) >= NOT_FOUND_AFTER ? { kind: "staff" } : { kind: "wait" };
}

/** A transfer Kickoff did apply: a pull's credit belongs in the website wallet now. */
async function markApplied(row: TransferRow, providerRef: string | null, now: number, note: string): Promise<boolean> {
  return tx(async () => {
    const changed = await run(
      "UPDATE game_transfers SET status = 'done', provider_ref = ?, checks = checks + 1, updated_at = ?, finished_at = ? WHERE id = ? AND status IN ('pending','unknown')",
      providerRef,
      now,
      now,
      row.id,
    );
    if (changed.changes === 1 && Number(row.amount) < 0) {
      await move(row.user_id, "balance", -Number(row.amount), "game_out", { ref: row.order_id, note, now });
    }
    return changed.changes === 1;
  });
}

/** A transfer Kickoff did not apply: a push's money goes back to the website wallet, a pull simply failed. */
async function markNotApplied(row: TransferRow, now: number, message: string): Promise<boolean> {
  if (Number(row.amount) > 0) return returnPush(row, now, message);
  const changed = await run(
    "UPDATE game_transfers SET status = 'failed', checks = checks + 1, message = ?, updated_at = ?, finished_at = ? WHERE id = ? AND status IN ('pending','unknown')",
    clip(message, 255),
    now,
    now,
    row.id,
  );
  return changed.changes === 1;
}

/**
 * Transfers whose answer never came, settled from the players' Kickoff history. Returns how many were
 * settled. `grace`: how long a row is left alone after it last changed (0 when staff ask for a check now).
 */
export async function reconcileTransfers(now = Date.now(), limit = 30, grace = PENDING_GRACE): Promise<number> {
  const rows = await q<TransferRow>("SELECT * FROM game_transfers WHERE status IN ('pending','unknown') AND updated_at <= ? ORDER BY id LIMIT ?", now - grace, limit);
  let settled = 0;
  for (const row of rows) {
    const entries = await history(row.username, Number(row.created_at) - MATCH_BEFORE, Math.min(now, Number(row.created_at) + MATCH_AFTER));
    const used = new Set(
      (await q<{ provider_ref: string }>("SELECT provider_ref FROM game_transfers WHERE username = ? AND provider_ref IS NOT NULL", row.username)).map((r) => r.provider_ref),
    );
    const decision = settleDecision(row, entries, used, now);
    if (decision.kind === "applied") {
      if (await markApplied(row, decision.ref, now, "ดึงเครดิตออกจากเกม (ตรวจย้อนหลัง)")) settled++;
      continue;
    }
    const why =
      decision.kind === "staff"
        ? "not confirmed in Kickoff's history: check the player in Kickoff, then settle by hand"
        : entries === null
          ? "Kickoff history could not be read"
          : null;
    await run("UPDATE game_transfers SET checks = checks + 1, message = COALESCE(?, message), updated_at = ? WHERE id = ?", why, now, row.id);
  }
  return settled;
}

/**
 * Staff settle a transfer by hand when the history cannot tell (they checked the player in Kickoff):
 * `applied` true means Kickoff did move the credit. Same money effects as `reconcileTransfers`.
 * Returns false when the transfer was already settled.
 */
export async function settleTransfer(id: number, applied: boolean, now = Date.now()): Promise<boolean> {
  const row = await q1<TransferRow>("SELECT * FROM game_transfers WHERE id = ? AND status IN ('pending','unknown')", id);
  if (!row) return false;
  return applied ? markApplied(row, null, now, "ดึงเครดิตออกจากเกม (ยืนยันโดยพนักงาน)") : markNotApplied(row, now, "settled by staff: not applied");
}

/**
 * Members whose website wallet holds at least a baht (an approved deposit, a refund, a prize…) and whose
 * game account is active, oldest first: their balance is pushed into the game. A member with a transfer
 * still open, or a push refused in the last FAILED_BACKOFF, waits.
 */
export async function sweepToGame(now = Date.now(), limit = 25): Promise<number> {
  const rows = await q<{ id: number }>(
    `SELECT u.id FROM users u JOIN game_accounts g ON g.user_id = u.id AND g.status = 'active'
     WHERE u.role = 'member' AND u.status = 'active' AND u.balance >= ?
       AND NOT EXISTS (
         SELECT 1 FROM game_transfers t WHERE t.user_id = u.id
           AND (t.status IN ('pending','unknown') OR (t.status = 'returned' AND t.updated_at > ?)))
     ORDER BY u.id LIMIT ?`,
    GAME_STEP,
    now - FAILED_BACKOFF,
    limit,
  );
  let pushed = 0;
  for (const r of rows) {
    const outcome = await pushToGame(r.id, { reason: "sweep", now: Date.now() });
    if (outcome.status === "done") pushed++;
  }
  return pushed;
}

export interface GameBalance {
  /** the member's Kickoff credit, satang */
  balance: number;
}

/** The member's credit in the game, read live; null without a game account (or when Kickoff has no such player). */
export async function gameBalanceOf(userId: number): Promise<GameBalance | null> {
  const account = await q1<{ username: string }>("SELECT username FROM game_accounts WHERE user_id = ?", userId);
  if (!account) return null;
  const player = await playerInfo(account.username);
  return player ? { balance: player.balance } : null;
}

/** Credit pushed but not confirmed yet (it is in neither the website wallet nor, as far as we know, the game). */
export async function inFlight(userId: number): Promise<number> {
  const r = await q1<{ s: number | null }>("SELECT SUM(amount) AS s FROM game_transfers WHERE user_id = ? AND status IN ('pending','unknown') AND amount > 0", userId);
  return Number(r?.s ?? 0);
}
