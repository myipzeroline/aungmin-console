import { beforeEach, expect, test, vi } from "vitest";
import { BKK_OFFSET_MS, bkkMs, HOUR } from "@/core/rules/time";
import { resolveRange } from "@/domain/periods";
import { dayOf } from "./derive";

/*
 * A range that starts or ends within a day: the whole days come from the summaries (here built from MariaDB, as
 * when MongoDB is down), each part-day is built for its part alone and the two are summed as one. The database
 * answers by the table read and the window asked; every query is kept to check the windows.
 */
type Row = Record<string, unknown>;
const calls: { sql: string; params: unknown[] }[] = [];
let answer: (sql: string, params: unknown[]) => Row[] = () => [];
vi.mock("@/server/db", () => ({
  q: async (sql: string, ...params: unknown[]) => {
    calls.push({ sql, params });
    return answer(sql, params);
  },
  q1: async () => null,
  tolerateMissingTable: async <T>(read: () => Promise<T>) => read(),
}));
vi.mock("@/server/mongo", () => ({ COLL: {}, mongoDb: async () => null }));

const { rangeStats } = await import("./store");

const NOW = bkkMs(2026, 11, 20, 12);
const [d15, d16, d17] = [15, 16, 17].map((d) => dayOf(bkkMs(2026, 11, d)));
const hourOf = (ms: number) => Math.floor((ms + BKK_OFFSET_MS) / HOUR);
/** The windows a table was read for (its own reads, not a subquery's), earliest first. */
const reads = (table: string) =>
  calls
    .filter((c) => c.sql.includes(`FROM ${table} WHERE`))
    .map((c) => c.params)
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])));

beforeEach(() => {
  calls.length = 0;
  answer = (sql, params) => {
    if (sql.includes("FROM game_txns ")) {
      if (params[0] === bkkMs(2026, 11, 15, 20)) return [{ d: d15, user_id: 1, bets: 100, house_win: 30 }];
      if (params[0] === bkkMs(2026, 11, 17))
        return [
          { d: d17, user_id: 1, bets: 50, house_win: -10 },
          { d: d17, user_id: 2, bets: 20, house_win: 5 },
        ];
    }
    if (sql.includes("FROM game_daily_stats "))
      return [
        { day_key: "2026-11-16", user_id: 1, bets: 1000, house_win: 100 },
        { day_key: "2026-11-16", user_id: 3, bets: 0, house_win: 0 },
      ];
    if (sql.includes("FROM deposits ") && params[0] === bkkMs(2026, 11, 15, 20)) return [{ hk: hourOf(bkkMs(2026, 11, 15, 21)), user_id: 2, n: 1, s: 500 }];
    return [];
  };
});

test("a night to the minute: the part-days counted for their part alone, the day between from its summary, all as one", async () => {
  const s = await rangeStats(resolveRange({ from: "2026-11-15T20:00", to: "2026-11-17T07:59" }, NOW)!, NOW);
  expect(s.days.map((d) => d._id)).toEqual([d15, d16, d17]);
  expect(s.days.map((d) => d.game)).toEqual([
    { players: 1, bets: 100, houseWin: 30 },
    { players: 1, bets: 1000, houseWin: 100 },
    { players: 2, bets: 70, houseWin: -5 },
  ]);
  expect(s.days[0].deposits).toMatchObject({ n: 1, sum: 500 });
  expect(s.days[0].deposits.hours[21]).toBe(500);
  // Each member once, over all three parts.
  expect(await s.users({ sortBy: "bets" })).toEqual([
    { u: 1, bets: 1150, houseWin: 120, dep: 0, wd: 0, affEarn: 0 },
    { u: 2, bets: 20, houseWin: 5, dep: 500, wd: 0, affEarn: 0 },
    { u: 3, bets: 0, houseWin: 0, dep: 0, wd: 0, affEarn: 0 },
  ]);
  expect(await s.users({ bettorsOnly: true, limit: 1, sortBy: "bets" })).toEqual([{ u: 1, bets: 1150, houseWin: 120, dep: 0, wd: 0, affEarn: 0 }]);
  expect(await s.players()).toBe(2);
  expect(await s.playersPerDay()).toEqual(
    new Map([
      [d15, 1],
      [d16, 1],
      [d17, 2],
    ]),
  );
  // AMB's own transactions for the parts only, the day's summary for the day between.
  expect(reads("game_txns")).toEqual([
    [bkkMs(2026, 11, 15, 20), bkkMs(2026, 11, 16)],
    [bkkMs(2026, 11, 17), bkkMs(2026, 11, 17, 8)],
  ]);
  expect(reads("game_daily_stats")).toEqual([["2026-11-16", "2026-11-16"]]);
  expect(reads("deposits")).toEqual([
    [bkkMs(2026, 11, 15, 20), bkkMs(2026, 11, 16)],
    [bkkMs(2026, 11, 16), bkkMs(2026, 11, 17)],
    [bkkMs(2026, 11, 17), bkkMs(2026, 11, 17, 8)],
  ]);
});

test("part of one day is that part alone, with no summary read", async () => {
  const s = await rangeStats(resolveRange({ from: "2026-11-17T00:00", to: "2026-11-17T07:59" }, NOW)!, NOW);
  expect(s.days.map((d) => d._id)).toEqual([d17]);
  expect(s.days[0].game).toEqual({ players: 2, bets: 70, houseWin: -5 });
  expect(reads("game_daily_stats")).toEqual([]);
  expect(reads("game_txns")).toEqual([[bkkMs(2026, 11, 17), bkkMs(2026, 11, 17, 8)]]);
});

test("whole days are read from the summaries as before, never from the games' transactions", async () => {
  const s = await rangeStats(resolveRange({ from: "2026-11-15T00:00", to: "2026-11-17T23:59" }, NOW)!, NOW);
  expect(s.days.map((d) => d._id)).toEqual([d15, d16, d17]);
  expect(reads("game_txns")).toEqual([]);
  expect(reads("game_daily_stats")).toEqual([["2026-11-15", "2026-11-17"]]);
});
