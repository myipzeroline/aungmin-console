import { beforeEach, describe, expect, test } from "vitest";
import { run } from "@/server/db";
import { hasTestDb, resetDb } from "@/test/db";
import { memberPlay, PLAY_PER_PAGE, type PlayFilter } from "./game-play";

/*
 * The check window's reading of a member's AMB play (game_txns as the member site's callbacks wrote them, and
 * the balance around each from game_moves), on MariaDB.
 */

const T = Date.UTC(2026, 11, 23, 8, 0);
const MIN = 60_000;
const day = { from: T - 24 * 60 * MIN, to: T + MIN };

type Txn = {
  user: number;
  product: string;
  txn: string;
  round?: string;
  game?: string;
  kind?: string;
  status: string;
  bet: number;
  debited?: number;
  credited?: number;
  at: number;
  updated?: number;
};

async function txn(t: Txn) {
  return (
    await run(
      `INSERT INTO game_txns (user_id, product_id, txn_id, round_id, game_code, status, kind, bet, debited, payout, credited, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      t.user,
      t.product,
      t.txn,
      t.round ?? null,
      t.game ?? null,
      t.status,
      t.kind ?? "bet",
      t.bet,
      t.debited ?? t.bet,
      t.credited ?? 0,
      t.credited ?? 0,
      t.at,
      t.updated ?? t.at,
    )
  ).lastId;
}

async function move(user: number, product: string, txnId: string, action: string, amount: number, balanceAfter: number, shortfall = 0) {
  await run(
    "INSERT INTO game_moves (user_id, product_id, txn_id, action, amount, shortfall, balance_after, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    user,
    product,
    txnId,
    action,
    amount,
    shortfall,
    balanceAfter,
    T,
  );
}

const filter = (o: Partial<PlayFilter> = {}): PlayFilter => ({ ...day, product: null, focus: "all", search: null, page: 1, ...o });

describe.skipIf(!hasTestDb)("a member's AMB play in the check window, on MariaDB", () => {
  beforeEach(async () => {
    await resetDb();
    await run("INSERT INTO game_products (product_id, name, grp) VALUES ('PGSOFT', 'PG Soft', 'slot'), ('SEXY', 'Sexy Gaming', 'casino')");
    await run(`INSERT INTO game_catalog (product_id, code, name, names) VALUES ('PGSOFT', 'lucky-neko', 'Lucky Neko', '{"th":"ลัคกี้ เนโกะ","en":"Lucky Neko"}')`);
    // Member 7: a win on PG Soft, a bet still waiting and a refunded one on Sexy, a reward.
    await txn({
      user: 7,
      product: "PGSOFT",
      txn: "pg-1",
      round: "1a2b-3c4d-106-0",
      game: "lucky-neko",
      status: "SETTLED",
      bet: 10_00,
      credited: 25_00,
      at: T - 180 * MIN,
    });
    await move(7, "PGSOFT", "pg-1", "bet", -10_00, 990_00);
    await move(7, "PGSOFT", "pg-1", "settle", 25_00, 1_015_00);
    await txn({ user: 7, product: "SEXY", txn: "sx-1", round: "S1", game: "MX-LIVE-001", status: "OPEN", bet: 50_00, at: T - 120 * MIN });
    await move(7, "SEXY", "sx-1", "bet", -50_00, 965_00);
    await txn({
      user: 7,
      product: "SEXY",
      txn: "sx-2",
      round: "S2",
      game: "MX-LIVE-001",
      status: "REFUND",
      bet: 20_00,
      at: T - 60 * MIN,
      updated: T - 50 * MIN,
    });
    await move(7, "SEXY", "sx-2", "bet", -20_00, 945_00);
    await move(7, "SEXY", "sx-2", "refund", 20_00, 965_00);
    await txn({ user: 7, product: "SEXY", txn: "rw-1", kind: "reward", status: "SETTLED", bet: 0, credited: 5_00, at: T - 30 * MIN });
    await move(7, "SEXY", "rw-1", "reward", 5_00, 970_00);
    // Not in the window: another member's bet, and member 7's from before the period.
    await txn({ user: 8, product: "PGSOFT", txn: "pg-other", status: "SETTLED", bet: 99_00, at: T - 10 * MIN });
    await txn({ user: 7, product: "PGSOFT", txn: "pg-old", status: "SETTLED", bet: 99_00, at: day.from - MIN });
  });

  test("the period's figures, its providers by how much was played, and every transaction newest first", async () => {
    const p = await memberPlay(7, filter(), "th");
    expect(p.figures).toEqual({ count: 4, stake: 60_00, payout: 30_00, net: -30_00, open: 1, openStake: 50_00 });
    expect(p.products).toEqual([
      { id: "SEXY", name: "Sexy Gaming", n: 3 },
      { id: "PGSOFT", name: "PG Soft", n: 1 },
    ]);
    expect(p.rows.map((r) => r.txnId)).toEqual(["rw-1", "sx-2", "sx-1", "pg-1"]);
    expect({ total: p.total, page: p.page, pages: p.pages }).toEqual({ total: 4, page: 1, pages: 1 });
    expect(p.rows[3]).toMatchObject({
      productId: "PGSOFT",
      product: "PG Soft",
      game: "ลัคกี้ เนโกะ",
      roundId: "1a2b-3c4d-106-0",
      status: "SETTLED",
      stake: 10_00,
      payout: 25_00,
      net: 15_00,
      before: 1_000_00,
      after: 1_015_00,
      shortfall: 0,
      replay: true,
      at: T - 180 * MIN,
    });
    // A refund cost nothing; its balance went out and came back.
    expect(p.rows[1]).toMatchObject({ status: "REFUND", stake: 0, payout: 0, net: 0, before: 965_00, after: 965_00, updatedAt: T - 50 * MIN });
    // A game's name the catalog does not know is its code; a reward has no replay.
    expect(p.rows[2]).toMatchObject({ game: "MX-LIVE-001", replay: true });
    expect(p.rows[0]).toMatchObject({ kind: "reward", replay: false });
  });

  test("one provider's figures and transactions", async () => {
    const p = await memberPlay(7, filter({ product: "SEXY" }), "th");
    expect(p.figures).toEqual({ count: 3, stake: 50_00, payout: 5_00, net: -45_00, open: 1, openStake: 50_00 });
    expect(p.rows.map((r) => r.txnId)).toEqual(["rw-1", "sx-2", "sx-1"]);
    // The provider list still offers every provider of the period.
    expect(p.products.map((x) => x.id)).toEqual(["SEXY", "PGSOFT"]);
  });

  test("the list narrowed to wins, bets still waiting, stakes given back, or one bet or round; the figures stay the period's", async () => {
    const ids = async (o: Partial<PlayFilter>) => (await memberPlay(7, filter(o), "th")).rows.map((r) => r.txnId);
    expect(await ids({ focus: "won" })).toEqual(["rw-1", "pg-1"]);
    expect(await ids({ focus: "open" })).toEqual(["sx-1"]);
    expect(await ids({ focus: "back" })).toEqual(["sx-2"]);
    expect(await ids({ search: "1a2b-3c4d-106-0" })).toEqual(["pg-1"]);
    expect(await ids({ search: "sx-2" })).toEqual(["sx-2"]);
    expect(await ids({ search: "pg-other" })).toEqual([]);
    const narrowed = await memberPlay(7, filter({ focus: "open" }), "th");
    expect({ total: narrowed.total, count: narrowed.figures.count }).toEqual({ total: 1, count: 4 });
  });

  test("a page at a time", async () => {
    for (let i = 0; i < PLAY_PER_PAGE; i++) await txn({ user: 7, product: "PGSOFT", txn: `bulk-${i}`, status: "SETTLED", bet: 1_00, at: T - 600 * MIN + i });
    const second = await memberPlay(7, filter({ page: 2 }), "th");
    expect({ total: second.total, page: second.page, pages: second.pages }).toEqual({ total: PLAY_PER_PAGE + 4, page: 2, pages: 2 });
    expect(second.rows.map((r) => r.txnId)).toEqual(["bulk-3", "bulk-2", "bulk-1", "bulk-0"]);
  });
});
