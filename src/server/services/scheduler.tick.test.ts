// src/server/services/scheduler.tick.test.ts
// One failing job must not stop the rest of a tick. Everything is stubbed.
import { describe, expect, it, vi } from "vitest";

const jobs = vi.hoisted(() => {
  const fail = () => vi.fn(async () => { throw new Error("boom"); });
  const ok = () => vi.fn(async () => {});
  return {
    payWeeklyCashback: fail(),
    payReferralCommission: fail(),
    expireDeposits: ok(),
    sealAudit: ok(),
    run: ok(),
    syncIfDue: fail(),
    syncGameStats: fail(),
    promoteMembers: ok(),
    ambCreditAlert: ok(),
  };
});

vi.mock("@/server/db", () => ({
  run: jobs.run,
  outsideTx: (f: () => void) => f(),
  withLock: async (_n: string, f: () => Promise<void>) => (await f(), { ran: true }),
  tolerateMissingTable: <T,>(f: () => Promise<T>) => f(),
}));
vi.mock("./weekly-cashback", () => ({ payWeeklyCashback: jobs.payWeeklyCashback }));
vi.mock("./game-stats", () => ({ payReferralCommission: jobs.payReferralCommission, syncGameStats: jobs.syncGameStats, SYNC_EVERY: 600_000 }));
vi.mock("./game-sync", () => ({ syncIfDue: jobs.syncIfDue }));
vi.mock("./levels", () => ({ promoteMembers: jobs.promoteMembers }));
vi.mock("./finance", () => ({ expireDeposits: jobs.expireDeposits }));
vi.mock("./employee-auth", () => ({ pruneEmployeeSessions: vi.fn(async () => {}) }));
vi.mock("./ratelimit", () => ({ pruneRateLimits: vi.fn(async () => {}) }));
vi.mock("@/server/stats/rollup", () => ({ rollupStats: vi.fn(async () => {}) }));
vi.mock("./audit", () => ({ sealAudit: jobs.sealAudit, verifyAudit: vi.fn(async () => {}) }));
vi.mock("./amb-credit", () => ({ ambCreditAlert: jobs.ambCreditAlert }));

import { gameTick, tick } from "./scheduler";

describe("scheduler tick", () => {
  it("runs the later jobs and writes the heartbeat when reward jobs fail", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(tick(Date.now())).resolves.toBeUndefined();
    expect(jobs.payWeeklyCashback).toHaveBeenCalled();
    expect(jobs.payReferralCommission).toHaveBeenCalled();
    expect(jobs.expireDeposits).toHaveBeenCalled();
    expect(jobs.sealAudit).toHaveBeenCalled();
    expect(jobs.ambCreditAlert).toHaveBeenCalled();
    expect(jobs.run).toHaveBeenCalled();
  });

  it("sums the daily figures and lifts VIP levels when the catalog sync and the figures fail", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(gameTick(Date.now())).resolves.toBeUndefined();
    expect(jobs.syncIfDue).toHaveBeenCalled();
    expect(jobs.syncGameStats).toHaveBeenCalled();
    expect(jobs.promoteMembers).toHaveBeenCalled();
  });
});
