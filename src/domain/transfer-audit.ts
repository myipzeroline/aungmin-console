import { addDays, DAY, dayKey, dayStartMs } from "@/core/rules/time";
import { rangeEdge } from "@/domain/periods";

/**
 * Checking a member on Pussy888 / 918Kiss from the game's own logs (the member page's "check" window):
 * the game's record of every move of credit on the member's account, set against the website's own
 * moves (transfer_moves) by order id. 918Kiss's credit log carries no order id (its OrderId is always ""):
 * a line without one is the website's move of the same amount sent just before it. Pure; the logs are
 * read in server/services/transfer-logs.ts.
 *
 * What staff are told about:
 *  - outside: the game moved credit under an order the website never made (the agent's back office,
 *    or anything else holding the agent's keys);
 *  - returned / failed: the game applied a move the website gave up on. In and returned: the member has
 *    the credit and got the money back too. Out and failed: the credit left the game, the main balance
 *    never got it;
 *  - open: the game applied it, the website is still waiting for the answer;
 *  - amount: the game moved another amount than the website asked;
 *  - missing: the website calls a move done, the game has no record of it.
 */

export type SiteMoveStatus = "pending" | "done" | "failed" | "unknown" | "returned";

/** A line of the game's credit log (satang of website money, signed: positive into the game). */
export interface GameMoveLine {
  id: string;
  at: number | null;
  amount: number;
  before: number | null;
  after: number | null;
  orderId: string;
  /** the account that moved it; null when it is this site's own (its agent or action user, never shown) */
  by: string | null;
  ip: string;
}

/** One of the website's own moves for the member on that game. */
export interface SiteMove {
  id: number;
  orderId: string;
  amount: number;
  status: SiteMoveStatus;
  reason: "member" | "staff" | "close";
  /** the staff member who moved it */
  staff: string | null;
  createdAt: number;
}

export type MoveProblem = "returned" | "failed" | "open" | "amount";

export type CheckedLine = GameMoveLine &
  (
    | {
        site: SiteMove;
        /** by the order id the line names, or by amount and time when it names none */ matchedBy: "order" | "time";
        problem: MoveProblem | null;
      }
    | { site: null; matchedBy: null; problem: "outside" }
  );

export interface MoveCheck {
  /** the game's lines in its order, each with the website's move under the same order id */
  lines: CheckedLine[];
  /** the website's done moves of the period the game does not list */
  missing: SiteMove[];
  /** lines with a problem, and missing moves */
  flagged: number;
  /** money in and out of the game, satang: by the game's log, and by the website's done moves it covers */
  totals: { game: { into: number; out: number }; site: { into: number; out: number } };
}

/**
 * A move made this near the period's end may be logged by the game after it: it is not called missing.
 * The game logs a move within a second of the website sending it.
 */
export const EDGE_MS = 60_000;

/**
 * A line without an order id is the website's move of the same amount sent at most MATCH_AFTER_MS before the
 * game logged it, or MATCH_BEFORE_MS after (the two clocks may differ a little); the nearest when there are
 * two. 918Kiss logs a move 0.3 to 0.8 seconds after the website sends it (2026-12-21).
 */
export const MATCH_AFTER_MS = 60_000;
export const MATCH_BEFORE_MS = 5_000;

function problemOf(line: GameMoveLine, move: SiteMove): MoveProblem | null {
  if (move.status === "returned") return "returned";
  if (move.status === "failed") return "failed";
  if (move.status === "pending" || move.status === "unknown") return "open";
  return move.amount === line.amount ? null : "amount";
}

/**
 * The game's credit log for a period set against the website's moves: `site` holds the member's moves on
 * that game made in the period (and a minute around it) and any whose order id the log names. `complete` is
 * false when only part of the log could be read; nothing is then called missing. Each move answers one line.
 */
export function checkMoves(lines: GameMoveLine[], site: SiteMove[], period: { from: number; to: number }, complete: boolean): MoveCheck {
  const byOrder = new Map(site.map((m) => [m.orderId.toLowerCase(), m]));
  const seen = new Set<number>();
  // First the lines that name an order: an order id the website never made stays outside.
  const found = lines.map((line): { move: SiteMove; by: "order" | "time" } | null => {
    const move = line.orderId ? byOrder.get(line.orderId.toLowerCase()) : undefined;
    if (!move || seen.has(move.id)) return null;
    seen.add(move.id);
    return { move, by: "order" };
  });
  // Then the lines that name none, by amount and time.
  lines.forEach((line, i) => {
    if (line.orderId || line.at === null) return;
    const at = line.at;
    let best: SiteMove | null = null;
    for (const m of site) {
      const lag = at - m.createdAt;
      if (seen.has(m.id) || m.amount !== line.amount || lag > MATCH_AFTER_MS || lag < -MATCH_BEFORE_MS) continue;
      if (!best || Math.abs(lag) < Math.abs(at - best.createdAt)) best = m;
    }
    if (!best) return;
    seen.add(best.id);
    found[i] = { move: best, by: "time" };
  });
  const checked: CheckedLine[] = lines.map((line, i) => {
    const f = found[i];
    return f ? { ...line, site: f.move, matchedBy: f.by, problem: problemOf(line, f.move) } : { ...line, site: null, matchedBy: null, problem: "outside" };
  });
  const missing = complete ? site.filter((m) => m.status === "done" && !seen.has(m.id) && m.createdAt >= period.from && m.createdAt < period.to - EDGE_MS) : [];
  const totals = { game: { into: 0, out: 0 }, site: { into: 0, out: 0 } };
  const count = (side: { into: number; out: number }, amount: number) => {
    if (amount > 0) side.into += amount;
    else side.out -= amount;
  };
  for (const line of checked) {
    count(totals.game, line.amount);
    if (line.site?.status === "done") count(totals.site, line.site.amount);
  }
  for (const m of missing) count(totals.site, m.amount);
  return { lines: checked, missing, flagged: checked.filter((l) => l.problem !== null).length + missing.length, totals };
}

/** The longest period checked at once, in days. */
export const LOG_MAX_DAYS = 31;

/**
 * The period staff picked, in Bangkok days ("YYYY-MM-DD") or minutes ("YYYY-MM-DDTHH:MM", the last counted in
 * full; periods.ts rangeEdge), as times: from the first to the end of the last, or to now when that is sooner.
 * Null unless both are real, in order, starting before now and ending by the end of today, and at most
 * LOG_MAX_DAYS days together.
 */
export function logPeriod(from: unknown, to: unknown, now: number): { from: number; to: number } | null {
  const start = typeof from === "string" ? rangeEdge(from, "from") : null;
  const end = typeof to === "string" ? rangeEdge(to, "to") : null;
  if (start === null || end === null || start >= end || start >= now || end > dayStartMs(addDays(dayKey(now), 1))) return null;
  if (end - start > LOG_MAX_DAYS * DAY) return null;
  return { from: start, to: Math.min(end, now) };
}
