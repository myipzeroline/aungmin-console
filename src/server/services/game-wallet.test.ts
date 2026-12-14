import { describe, expect, test } from "vitest";
import type { HistoryEntry } from "@/server/kickoff";
import { MATCH_AFTER, MATCH_BEFORE, matchTransfer, NOT_FOUND_AFTER, settleDecision } from "./game-wallet";

const at = Date.UTC(2026, 11, 14, 5, 0, 0);
const entry = (type: HistoryEntry["type"], amount: number, offset: number, ref: string): HistoryEntry => ({ type, amount, at: at + offset, ref });

describe("finding a lost transfer in Kickoff's history", () => {
  const push = { amount: 100_00, created_at: at };
  const pull = { amount: -50_00, created_at: at };

  test("a push is found as a deposit of the same amount shortly after it", () => {
    const e = entry("deposit", 100_00, 5_000, "a");
    expect(matchTransfer(push, [e], new Set())).toEqual(e);
  });

  test("a pull is found as a withdrawal; the kind and the amount must both agree", () => {
    expect(matchTransfer(pull, [entry("deposit", 50_00, 1_000, "a"), entry("withdraw", 60_00, 1_000, "b")], new Set())).toBeNull();
    expect(matchTransfer(pull, [entry("withdraw", 50_00, 1_000, "c")], new Set())?.ref).toBe("c");
    expect(matchTransfer(push, [entry("withdraw", 100_00, 1_000, "d")], new Set())).toBeNull();
  });

  test("only rows from two minutes before to ten minutes after the transfer count", () => {
    expect(MATCH_BEFORE).toBe(2 * 60_000);
    expect(MATCH_AFTER).toBe(10 * 60_000);
    expect(matchTransfer(push, [entry("deposit", 100_00, -MATCH_BEFORE, "edge")], new Set())?.ref).toBe("edge");
    expect(matchTransfer(push, [entry("deposit", 100_00, -MATCH_BEFORE - 1, "early")], new Set())).toBeNull();
    expect(matchTransfer(push, [entry("deposit", 100_00, MATCH_AFTER, "edge")], new Set())?.ref).toBe("edge");
    expect(matchTransfer(push, [entry("deposit", 100_00, MATCH_AFTER + 1, "late")], new Set())).toBeNull();
  });

  test("a row another transfer already claimed is skipped, and the earliest of the rest wins", () => {
    const rows = [entry("deposit", 100_00, 60_000, "later"), entry("deposit", 100_00, 1_000, "taken"), entry("deposit", 100_00, 30_000, "earlier")];
    expect(matchTransfer(push, rows, new Set(["taken"]))?.ref).toBe("earlier");
  });
});

describe("what the reconcile does with a lost transfer", () => {
  const push = { amount: 100_00, created_at: at };
  const found = entry("deposit", 100_00, 5_000, "k1");

  test("a transfer found in the history is applied, with the row it matched", () => {
    expect(settleDecision(push, [found], new Set(), at + 60_000)).toEqual({ kind: "applied", ref: "k1" });
  });

  test("not found yet, or a history that could not be read, waits while the transfer is young", () => {
    expect(settleDecision(push, [], new Set(), at + 60_000)).toEqual({ kind: "wait" });
    expect(settleDecision(push, null, new Set(), at + 60_000)).toEqual({ kind: "wait" });
  });

  test("never undone by itself: once old and still not found, it goes to staff", () => {
    // Kickoff's history format and time zone are unconfirmed: an absence there is not proof, and undoing
    // a push Kickoff did apply would pay the member twice.
    expect(settleDecision(push, [], new Set(), at + NOT_FOUND_AFTER)).toEqual({ kind: "staff" });
    expect(settleDecision(push, null, new Set(), at + NOT_FOUND_AFTER)).toEqual({ kind: "staff" });
    expect(settleDecision({ amount: -50_00, created_at: at }, [], new Set(), at + NOT_FOUND_AFTER)).toEqual({ kind: "staff" });
  });
});
