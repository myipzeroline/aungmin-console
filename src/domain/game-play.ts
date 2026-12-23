/*
 * A member's AMB game transactions in the check window on their page (server/services/game-play.ts): what each
 * did to the balance, the balance around it (game_moves), and how to ask AMB for the provider's replay of a bet.
 */

/** Transactions whose stake went back (refunded, rejected, voided): they cost and paid nothing. */
export const RETURNED_STATUSES = ["REFUND", "REJECT", "VOID"] as const;
/** Stakes taken that no game has settled yet. */
export const WAITING_STATUSES = ["OPEN", "WAITING"] as const;

const RETURNED = new Set<string>(RETURNED_STATUSES);

/** What the check window's list can be narrowed to: everything, wins, bets still waiting, stakes given back. */
export const PLAY_FOCUS = ["all", "won", "open", "back"] as const;
export type PlayFocus = (typeof PLAY_FOCUS)[number];
export const isPlayFocus = (v: unknown): v is PlayFocus => typeof v === "string" && (PLAY_FOCUS as readonly string[]).includes(v);

/** What a transaction took from the balance and paid into it, satang: nothing once its stake went back. */
export function playAmounts(status: string, debited: number, credited: number): { stake: number; payout: number; net: number } {
  if (RETURNED.has(status)) return { stake: 0, payout: 0, net: 0 };
  return { stake: debited, payout: credited, net: credited - debited };
}

/** Products AMB has no replay for (its seamless guide, "Products not have Replay"). */
const NO_REPLAY = new Set(["SIMPLEPLAY", "AGGAME", "EVOPLAY", "ALLBET", "GOLDY"]);

export interface ReplayRequest {
  productId: string;
  username: string;
  betId: string;
  parentBetId?: string;
  gameCode?: string;
}

/**
 * What to ask AMB's betTransactionReplay for a transaction, or null when it has no replay: only a stake (not
 * a reward, a tip, a fishing game's move, nor a round's payout recorded under an id of its own) on a product
 * with replays. PG Soft also needs the round, as the parent bet, and the game.
 */
export function replayRequest(
  t: { productId: string; kind: string; txnId: string; roundId: string | null; gameCode: string | null; bet: number },
  username: string,
): ReplayRequest | null {
  if (t.kind !== "bet" || t.bet <= 0 || NO_REPLAY.has(t.productId)) return null;
  if (t.productId !== "PGSOFT") return { productId: t.productId, username, betId: t.txnId };
  if (!t.roundId || !t.gameCode) return null;
  return { productId: t.productId, username, betId: t.txnId, parentBetId: t.roundId, gameCode: t.gameCode };
}

/**
 * The member's balance before a transaction's first move and after its last (its moves in order), and what
 * a take-back could not cover; null when nothing moved.
 */
export function balanceSpan(
  moves: readonly { amount: number; shortfall: number; balanceAfter: number }[],
): { before: number; after: number; shortfall: number } | null {
  if (moves.length === 0) return null;
  const first = moves[0];
  return {
    before: first.balanceAfter - first.amount,
    after: moves[moves.length - 1].balanceAfter,
    shortfall: moves.reduce((sum, m) => sum + m.shortfall, 0),
  };
}

/** A bet or round number staff typed to find: trimmed, at most 120 characters (the longest stored); null for none. */
export function betSearch(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim().slice(0, 120);
  return s === "" ? null : s;
}
