import { expect, test, vi } from "vitest";
import { bkkMs } from "@/core/rules/time";
import { resolveRange, type DateRange } from "@/domain/periods";
import { dayOf, emptyDay } from "./derive";
import type { DayStats } from "./types";

/*
 * The money-flow chart over a range that starts or ends within a day: its own hours, counted exactly, each
 * against the same hour of the 7 whole days before. The day summaries are handed over: the range's own
 * (exact) when it cuts into a day, the days before (whole) for the averages.
 */
const NOW = bkkMs(2026, 11, 20, 12);
const today = dayOf(NOW);
const withHours = (d: number, deposits: Record<number, number>, withdrawals: Record<number, number> = {}): DayStats => {
  const x = emptyDay(d, NOW);
  for (const [h, v] of Object.entries(deposits)) x.deposits.hours[Number(h)] = v;
  for (const [h, v] of Object.entries(withdrawals)) x.withdrawals.hours[Number(h)] = v;
  return x;
};
const asked: DateRange[] = [];
vi.mock("@/server/stats/store", () => ({
  rangeStats: async (r: DateRange) => {
    asked.push(r);
    if (!r.whole) return { days: [withHours(today, { 8: 300, 9: 900, 10: 50 }, { 9: 400 })] };
    // The 7 days before: hour 9 had 700 in each, hour 8 had 70.
    return { days: Array.from({ length: 7 }, (_, i) => withHours(today - 7 + i, { 8: 70, 9: 700 }, { 9: 100 })) };
  },
}));
vi.mock("@/server/db", () => ({ q: async () => [], tolerateMissingColumn: async <T>(read: () => Promise<T>) => read(), tolerateMissingTable: async <T>(read: () => Promise<T>) => read() }));

const { moneyFlow } = await import("./flow");

test("part of today: its own hours, the averages only for the hours it covers in full", async () => {
  const range = resolveRange({ from: "2026-11-20T08:30", to: "2026-11-20T10:14" }, NOW)!;
  const flow = await moneyFlow(range, NOW, () => "");
  expect(flow.kind).toBe("hours");
  expect(flow.points).toEqual([
    { label: "08:00", startMs: bkkMs(2026, 11, 20, 8), deposits: 300, withdrawals: 0, depositsAvg: null, withdrawalsAvg: null },
    { label: "09:00", startMs: bkkMs(2026, 11, 20, 9), deposits: 900, withdrawals: 400, depositsAvg: 700, withdrawalsAvg: 100 },
    { label: "10:00", startMs: bkkMs(2026, 11, 20, 10), deposits: 50, withdrawals: 0, depositsAvg: null, withdrawalsAvg: null },
  ]);
  // The range itself, exactly; then the 7 whole days before it.
  expect(asked.map((r) => [r.from, r.to, r.whole])).toEqual([
    ["2026-11-20", "2026-11-20", false],
    ["2026-11-13", "2026-11-19", true],
  ]);
});

test("a range that runs on past now stops at the hour now is in", async () => {
  const range = resolveRange({ from: "2026-11-20T08:00", to: "2026-11-20T23:59" }, NOW)!;
  const flow = await moneyFlow(range, NOW, () => "");
  expect(flow.points.map((p) => p.label)).toEqual(["08:00", "09:00", "10:00", "11:00", "12:00"]);
});
