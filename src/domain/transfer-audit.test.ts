import { describe, expect, test } from "vitest";
import { checkMoves, logPeriod, type GameMoveLine, type SiteMove } from "./transfer-audit";

// 2026-12-22 in Bangkok: 00:00 to 24:00 (UTC+7).
const FROM = Date.UTC(2026, 11, 21, 17, 0, 0);
const TO = Date.UTC(2026, 11, 22, 17, 0, 0);
const NOON = Date.UTC(2026, 11, 22, 5, 0, 0);

const line = (o: Partial<GameMoveLine> = {}): GameMoveLine => ({
  id: "1",
  at: NOON + 400,
  amount: 100_00,
  before: 0,
  after: 100_00,
  orderId: "o1",
  by: null,
  ip: "1.2.3.4",
  ...o,
});
const site = (o: Partial<SiteMove> = {}): SiteMove => ({
  id: 1,
  orderId: "o1",
  amount: 100_00,
  status: "done",
  reason: "member",
  staff: null,
  createdAt: NOON,
  ...o,
});

describe("matching the game's credit log with the website's moves", () => {
  test("a line under the website's own order, for the same amount and done on both sides, needs nothing", () => {
    const r = checkMoves([line()], [site()], { from: FROM, to: TO }, true);
    expect(r.lines).toEqual([{ ...line(), site: site(), problem: null }]);
    expect(r.missing).toEqual([]);
    expect(r.flagged).toBe(0);
  });

  test("order ids are matched whatever their case: the game may write them back in capitals", () => {
    const r = checkMoves([line({ orderId: "O1" })], [site()], { from: FROM, to: TO }, true);
    expect(r.lines[0]).toMatchObject({ site: { id: 1 }, problem: null });
  });

  test("credit moved under an order the website never made is outside: someone moved it elsewhere", () => {
    const r = checkMoves([line({ orderId: "theirs", by: "someone" })], [], { from: FROM, to: TO }, true);
    expect(r.lines).toEqual([{ ...line({ orderId: "theirs", by: "someone" }), site: null, problem: "outside" }]);
    expect(r.flagged).toBe(1);
  });

  test("the game applied a move the website gave up on: in and returned is paid twice, out and failed never paid", () => {
    const r = checkMoves(
      [line({ orderId: "in1" }), line({ orderId: "out1", amount: -50_00 }), line({ orderId: "wait1" }), line({ orderId: "odd1", amount: 90_00 })],
      [
        site({ id: 1, orderId: "in1", status: "returned" }),
        site({ id: 2, orderId: "out1", amount: -50_00, status: "failed" }),
        site({ id: 3, orderId: "wait1", status: "unknown" }),
        site({ id: 4, orderId: "odd1", amount: 100_00 }),
      ],
      { from: FROM, to: TO },
      true,
    );
    expect(r.lines.map((l) => l.problem)).toEqual(["returned", "failed", "open", "amount"]);
    expect(r.flagged).toBe(4);
  });

  test("a move the website calls done that the game does not list is missing, unless it is too near the period's end to tell", () => {
    const shown = site({ id: 1, orderId: "seen" });
    const lost = site({ id: 2, orderId: "lost", createdAt: NOON + 60_000 });
    const late = site({ id: 3, orderId: "late", createdAt: TO - 30_000 });
    const refused = site({ id: 4, orderId: "refused", status: "returned" });
    const r = checkMoves([line({ orderId: "seen" })], [shown, lost, late, refused], { from: FROM, to: TO }, true);
    expect(r.missing).toEqual([lost]);
    expect(r.flagged).toBe(1);
  });

  test("when only part of the game's log could be read, nothing is called missing", () => {
    const r = checkMoves([], [site({ orderId: "lost" })], { from: FROM, to: TO }, false);
    expect(r.missing).toEqual([]);
  });

  test("totals: in and out by the game's log, and by the website's done moves the same log covers", () => {
    const r = checkMoves(
      [
        line({ orderId: "a", amount: 100_00 }),
        line({ orderId: "b", amount: -30_00 }),
        line({ orderId: "theirs", amount: 500_00 }),
        line({ orderId: "c", amount: 20_00 }),
      ],
      [
        site({ id: 1, orderId: "a", amount: 100_00 }),
        site({ id: 2, orderId: "b", amount: -30_00 }),
        site({ id: 3, orderId: "c", amount: 20_00, status: "returned" }),
        site({ id: 4, orderId: "lost", amount: -40_00, createdAt: NOON + 1_000 }),
      ],
      { from: FROM, to: TO },
      true,
    );
    expect(r.totals).toEqual({ game: { into: 620_00, out: 30_00 }, site: { into: 100_00, out: 70_00 } });
  });
});

describe("the period staff check", () => {
  // 2026-12-23 15:00 in Bangkok.
  const NOW = Date.UTC(2026, 11, 23, 8, 0, 0);

  test("whole Bangkok days from the first to the last, the last ending now when it is today", () => {
    expect(logPeriod("2026-12-22", "2026-12-22", NOW)).toEqual({ from: FROM, to: TO });
    expect(logPeriod("2026-12-22", "2026-12-23", NOW)).toEqual({ from: FROM, to: NOW });
  });

  test("31 days at most, never backwards, never in the future, and only real dates", () => {
    expect(logPeriod("2026-11-23", "2026-12-23", NOW)).not.toBeNull();
    expect(logPeriod("2026-11-22", "2026-12-23", NOW)).toBeNull();
    expect(logPeriod("2026-12-23", "2026-12-22", NOW)).toBeNull();
    expect(logPeriod("2026-12-24", "2026-12-24", NOW)).toBeNull();
    expect(logPeriod("2026-02-30", "2026-03-01", NOW)).toBeNull();
    expect(logPeriod("yesterday", "2026-12-23", NOW)).toBeNull();
    expect(logPeriod(undefined, 5, NOW)).toBeNull();
  });
});
