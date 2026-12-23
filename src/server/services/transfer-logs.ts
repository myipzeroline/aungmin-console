import "server-only";
import { redact } from "@/domain/redact";
import { checkMoves, MATCH_AFTER_MS, MATCH_BEFORE_MS, type GameMoveLine, type MoveCheck, type SiteMove, type SiteMoveStatus } from "@/domain/transfer-audit";
import { q, q1 } from "@/server/db";
import {
  gameLog,
  PRODUCT_NAME,
  reportsReady,
  scoreLog,
  transferConfig,
  transferHidden,
  type GameLogRow,
  type ScoreLogRow,
  type TransferProduct,
} from "@/server/transfer-api";

/*
 * A member's Pussy888 / 918Kiss as the game itself recorded it, for the check window on the member's page:
 * the rounds they played (GameLog) and every move of credit on their account (UserscoreLog), the latter set
 * against the website's own moves (domain/transfer-audit.ts). Read live from the game each time, never
 * stored. Both logs are on the report address: a game without one has neither. Callers have
 * checked who may see it.
 */

export type LogFailure = "noAccount" | "noReports" | "api";
type Period = { from: number; to: number };
type Outcome<T> = { ok: true; data: T } | { ok: false; error: LogFailure };

/** Rounds on one page of the check window. */
export const ROUNDS_PER_PAGE = 50;
/** The credit log is read whole for the check, up to this many of the game's pages; past them it is cut short. */
const SCORE_PAGES = 15;

async function accountOf(userId: number, product: TransferProduct): Promise<string | null> {
  const row = await q1<{ username: string }>("SELECT username FROM transfer_accounts WHERE user_id = ? AND product = ?", userId, product);
  return row?.username ?? null;
}

const failed = (product: TransferProduct, what: string, username: string, error: unknown): { ok: false; error: LogFailure } => {
  console.error(`[transfer-logs] ${PRODUCT_NAME[product]} ${what} of ${username}:`, error instanceof Error ? error.message : error);
  return { ok: false, error: "api" };
};

export interface RoundsPage {
  username: string;
  page: number;
  pages: number;
  /** rounds in the whole period */
  total: number;
  /** the period's bets and what the game paid back, satang */
  bet: number;
  win: number;
  rows: GameLogRow[];
  /** the game is still building the log: ask again in a moment */
  busy: boolean;
}

/** One page of the rounds the member played in the period, with the period's bets and wins. */
export async function memberRounds(userId: number, product: TransferProduct, period: Period, page: number): Promise<Outcome<RoundsPage>> {
  if (!reportsReady(product)) return { ok: false, error: "noReports" };
  const username = await accountOf(userId, product);
  if (!username) return { ok: false, error: "noAccount" };
  try {
    const r = await gameLog(product, username, period.from, period.to, page, ROUNDS_PER_PAGE);
    return {
      ok: true,
      data: { username, page, pages: Math.max(1, Math.ceil(r.total / ROUNDS_PER_PAGE)), total: r.total, bet: r.bet, win: r.win, rows: r.rows, busy: r.busy },
    };
  } catch (error) {
    return failed(product, "rounds", username, error);
  }
}

export interface CreditCheck extends MoveCheck {
  username: string;
  /** the whole log was read: false when it went past SCORE_PAGES (a shorter period reads it all) */
  complete: boolean;
}

/** Every move of credit on the member's account in the period, by the game's log, matched with the website's. */
export async function memberCredit(userId: number, product: TransferProduct, period: Period): Promise<Outcome<CreditCheck>> {
  if (!reportsReady(product)) return { ok: false, error: "noReports" };
  const username = await accountOf(userId, product);
  if (!username) return { ok: false, error: "noAccount" };
  const rows: ScoreLogRow[] = [];
  let total = 0;
  try {
    const seen = new Set<string>();
    for (let page = 1; page <= SCORE_PAGES; page++) {
      const r = await scoreLog(product, username, period.from, period.to, page);
      total = r.total;
      // A game that ignores the page past its last one sends the same lines again: they add nothing.
      const fresh = r.rows.filter((x) => !x.id || !seen.has(x.id));
      for (const x of fresh) if (x.id) seen.add(x.id);
      rows.push(...fresh);
      if (fresh.length === 0 || rows.length >= total) break;
    }
  } catch (error) {
    return failed(product, "credit log", username, error);
  }

  // The website's moves are this site's agent or action user on the game: those names never reach a screen.
  const cfg = transferConfig(product);
  const own = new Set([cfg?.agent, cfg?.actionUser].filter((v): v is string => !!v).map((v) => v.toLowerCase()));
  const hidden = transferHidden();
  const lines: GameMoveLine[] = rows.map((r) => ({ ...r, by: r.by && !own.has(r.by.toLowerCase()) ? redact(r.by, hidden) : null }));

  const orders = [...new Set(lines.map((l) => l.orderId).filter(Boolean))];
  const moves = await q<{
    id: number;
    order_id: string;
    amount: number;
    status: SiteMoveStatus;
    reason: SiteMove["reason"];
    staff: string | null;
    created_at: number;
  }>(
    `SELECT m.id, m.order_id, m.amount, m.status, m.reason, COALESCE(s.username, s.name) AS staff, m.created_at
     FROM transfer_moves m LEFT JOIN employees s ON s.id = m.actor_id
     WHERE m.user_id = ? AND m.product = ? AND ((m.created_at >= ? AND m.created_at < ?)${orders.length ? " OR m.order_id IN (?)" : ""})
     ORDER BY m.id DESC LIMIT 2000`,
    userId,
    product,
    // A minute around the period: a line logged just after it starts may answer a move sent just before.
    period.from - MATCH_AFTER_MS,
    period.to + MATCH_BEFORE_MS,
    ...(orders.length ? [orders] : []),
  );
  const site: SiteMove[] = moves.map((m) => ({
    id: Number(m.id),
    orderId: m.order_id,
    amount: Number(m.amount),
    status: m.status,
    reason: m.reason,
    staff: m.staff,
    createdAt: Number(m.created_at),
  }));
  const complete = rows.length >= total;
  return { ok: true, data: { username, complete, ...checkMoves(lines, site, period, complete) } };
}
