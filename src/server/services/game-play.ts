import "server-only";
import { balanceSpan, playAmounts, replayRequest, RETURNED_STATUSES, WAITING_STATUSES, type PlayFocus } from "@/domain/game-play";
import { ambUsername, productName } from "@/domain/game-products";
import type { Locale } from "@/i18n/config";
import { AmbError, ambPrefix, ambReady, ambReplay } from "@/server/amb";
import { localName } from "@/server/data/game-history";
import { q, q1 } from "@/server/db";

/*
 * The check window on a member's page for the AMB games: every transaction the games made on the member's
 * balance (game_txns, which the member site writes as AMB's callbacks arrive), the balance around each
 * (game_moves), and the provider's own replay of a bet, asked of AMB. Callers have checked who may see it.
 */

/** Transactions on one page of the check window. */
export const PLAY_PER_PAGE = 50;

export interface PlayFilter {
  /** the period, ms: bets placed from `from` until before `to` */
  from: number;
  to: number;
  /** one provider, or null for all */
  product: string | null;
  /** narrows the list; the figures stay the period's */
  focus: PlayFocus;
  /** a bet or round number: narrows the list too */
  search: string | null;
  page: number;
}

export interface PlayRow {
  /** our id of the transaction: what the replay is asked by */
  id: number;
  /** when the bet was placed, and when the transaction last changed (settled, refunded …) */
  at: number;
  updatedAt: number;
  productId: string;
  product: string;
  /** the game's name, its code when the catalog does not know it, null for none (a reward, a fishing move) */
  game: string | null;
  txnId: string;
  roundId: string | null;
  kind: string;
  status: string;
  /** what it took from the balance and paid into it, satang (nothing once its stake went back) */
  stake: number;
  payout: number;
  net: number;
  /** the member's balance before its first move and after its last; null when nothing moved */
  before: number | null;
  after: number | null;
  /** what a take-back could not cover (staff follow it up) */
  shortfall: number;
  /** AMB has the provider's replay of it */
  replay: boolean;
}

export interface PlayFigures {
  count: number;
  stake: number;
  payout: number;
  /** the member's result: payout less stake */
  net: number;
  /** stakes taken that no game has settled yet */
  open: number;
  openStake: number;
}

export interface PlayPage {
  page: number;
  pages: number;
  /** transactions in the list (the period's, narrowed) */
  total: number;
  /** the period's figures, of the provider picked */
  figures: PlayFigures;
  /** the providers the member played in the period, most transactions first */
  products: { id: string; name: string; n: number }[];
  rows: PlayRow[];
}

const quoted = (values: readonly string[]) => values.map((v) => `'${v}'`).join(", ");
const BACK = quoted(RETURNED_STATUSES);
const WAITING = quoted(WAITING_STATUSES);

const FOCUS: Record<PlayFocus, string> = {
  all: "",
  won: " AND t.kind IN ('bet', 'reward') AND t.status = 'SETTLED' AND t.credited > t.debited",
  open: ` AND t.status IN (${WAITING})`,
  back: ` AND t.status IN (${BACK})`,
};

type TxnRow = {
  id: number;
  product_id: string;
  txn_id: string;
  round_id: string | null;
  game_code: string | null;
  kind: string;
  status: string;
  bet: number;
  debited: number;
  credited: number;
  created_at: number;
  updated_at: number;
  game_name: string | null;
  names: string | null;
  product: string | null;
};

/** One page of the member's transactions in the period, newest first, with the period's figures and providers. */
export async function memberPlay(userId: number, f: PlayFilter, lang: Locale): Promise<PlayPage> {
  const period = "t.user_id = ? AND t.created_at >= ? AND t.created_at < ?";
  const periodArgs = [userId, f.from, f.to];
  const product = f.product ? " AND t.product_id = ?" : "";
  const productArgs = f.product ? [f.product] : [];
  const narrowed = FOCUS[f.focus] + (f.search ? " AND (t.txn_id = ? OR t.round_id = ?)" : "");
  const narrowArgs = f.search ? [f.search, f.search] : [];

  const [figures, products, counted] = await Promise.all([
    q1<{ n: number; stake: number | null; payout: number | null; open_n: number | null; open_stake: number | null }>(
      `SELECT COUNT(*) AS n,
              SUM(CASE WHEN t.status IN (${BACK}) THEN 0 ELSE t.debited END) AS stake,
              SUM(CASE WHEN t.status IN (${BACK}) THEN 0 ELSE t.credited END) AS payout,
              SUM(t.status IN (${WAITING})) AS open_n,
              SUM(CASE WHEN t.status IN (${WAITING}) THEN t.debited ELSE 0 END) AS open_stake
       FROM game_txns t WHERE ${period}${product}`,
      ...periodArgs,
      ...productArgs,
    ),
    q<{ product_id: string; name: string | null; n: number }>(
      `SELECT t.product_id, MAX(p.name) AS name, COUNT(*) AS n
       FROM game_txns t LEFT JOIN game_products p ON p.product_id = t.product_id
       WHERE ${period} GROUP BY t.product_id ORDER BY n DESC, t.product_id`,
      ...periodArgs,
    ),
    narrowed
      ? q1<{ n: number }>(`SELECT COUNT(*) AS n FROM game_txns t WHERE ${period}${product}${narrowed}`, ...periodArgs, ...productArgs, ...narrowArgs)
      : null,
  ]);

  const stake = Number(figures?.stake ?? 0);
  const payout = Number(figures?.payout ?? 0);
  const total = Number((narrowed ? counted : figures)?.n ?? 0);
  const pages = Math.max(1, Math.ceil(total / PLAY_PER_PAGE));
  const page = Math.min(f.page, pages);

  const rows = await q<TxnRow>(
    `SELECT t.id, t.product_id, t.txn_id, t.round_id, t.game_code, t.kind, t.status, t.bet, t.debited, t.credited, t.created_at, t.updated_at,
            c.name AS game_name, c.names, p.name AS product
     FROM game_txns t
     LEFT JOIN game_catalog c ON c.product_id = t.product_id AND c.code = t.game_code
     LEFT JOIN game_products p ON p.product_id = t.product_id
     WHERE ${period}${product}${narrowed}
     ORDER BY t.created_at DESC, t.id DESC LIMIT ? OFFSET ?`,
    ...periodArgs,
    ...productArgs,
    ...narrowArgs,
    PLAY_PER_PAGE,
    (page - 1) * PLAY_PER_PAGE,
  );

  // The balance around each: its moves in the order they happened.
  const ids = [...new Set(rows.map((r) => r.txn_id))];
  const moves = ids.length
    ? await q<{ product_id: string; txn_id: string; amount: number; shortfall: number; balance_after: number }>(
        "SELECT m.product_id, m.txn_id, m.amount, m.shortfall, m.balance_after FROM game_moves m WHERE m.user_id = ? AND m.txn_id IN (?) ORDER BY m.id",
        userId,
        ids,
      )
    : [];
  const movesOf = new Map<string, { amount: number; shortfall: number; balanceAfter: number }[]>();
  for (const m of moves) {
    const key = `${m.product_id}\n${m.txn_id}`;
    const list = movesOf.get(key) ?? [];
    list.push({ amount: Number(m.amount), shortfall: Number(m.shortfall), balanceAfter: Number(m.balance_after) });
    movesOf.set(key, list);
  }

  const username = ambUsername(ambPrefix(), userId);
  return {
    page,
    pages,
    total,
    figures: {
      count: Number(figures?.n ?? 0),
      stake,
      payout,
      net: payout - stake,
      open: Number(figures?.open_n ?? 0),
      openStake: Number(figures?.open_stake ?? 0),
    },
    products: products.map((p) => ({ id: p.product_id, name: p.name ?? productName(p.product_id), n: Number(p.n) })),
    rows: rows.map((r): PlayRow => {
      const span = balanceSpan(movesOf.get(`${r.product_id}\n${r.txn_id}`) ?? []);
      return {
        id: Number(r.id),
        at: Number(r.created_at),
        updatedAt: Number(r.updated_at),
        productId: r.product_id,
        product: r.product ?? productName(r.product_id),
        game: r.game_name ? localName(r.names, r.game_name, lang) : r.game_code,
        txnId: r.txn_id,
        roundId: r.round_id,
        kind: r.kind,
        status: r.status,
        ...playAmounts(r.status, Number(r.debited), Number(r.credited)),
        before: span?.before ?? null,
        after: span?.after ?? null,
        shortfall: span?.shortfall ?? 0,
        replay:
          replayRequest(
            { productId: r.product_id, kind: r.kind, txnId: r.txn_id, roundId: r.round_id, gameCode: r.game_code, bet: Number(r.bet) },
            username,
          ) !== null,
      };
    }),
  };
}

export type ReplayFailure = "notFound" | "noReplay" | "notReady" | "ipRefused" | "api";

/** The provider's replay of one of the member's bets (by our id of it), asked of AMB: a link for staff to open. */
export async function memberReplay(userId: number, id: number): Promise<{ ok: true; url: string } | { ok: false; error: ReplayFailure; ip?: string }> {
  const t = await q1<{ product_id: string; txn_id: string; round_id: string | null; game_code: string | null; kind: string; bet: number }>(
    "SELECT t.product_id, t.txn_id, t.round_id, t.game_code, t.kind, t.bet FROM game_txns t WHERE t.id = ? AND t.user_id = ?",
    id,
    userId,
  );
  if (!t) return { ok: false, error: "notFound" };
  const ask = replayRequest(
    { productId: t.product_id, kind: t.kind, txnId: t.txn_id, roundId: t.round_id, gameCode: t.game_code, bet: Number(t.bet) },
    ambUsername(ambPrefix(), userId),
  );
  if (!ask) return { ok: false, error: "noReplay" };
  if (!ambReady()) return { ok: false, error: "notReady" };
  try {
    return { ok: true, url: await ambReplay(ask) };
  } catch (error) {
    // AMB answers only from the addresses on the agent's list: say which one to add.
    if (error instanceof AmbError && error.refusedIp) return { ok: false, error: "ipRefused", ip: error.refusedIp };
    console.error(`[game-play] replay of ${t.product_id} ${t.txn_id}:`, error instanceof Error ? error.message : error);
    return { ok: false, error: "api" };
  }
}
