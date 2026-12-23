import { expect, test } from "vitest";
import { balanceSpan, betSearch, isPlayFocus, playAmounts, replayRequest } from "./game-play";

test("a refunded, rejected or voided transaction costs and pays nothing; any other counts what really moved", () => {
  expect(playAmounts("SETTLED", 100_00, 250_00)).toEqual({ stake: 100_00, payout: 250_00, net: 150_00 });
  expect(playAmounts("OPEN", 40_00, 0)).toEqual({ stake: 40_00, payout: 0, net: -40_00 });
  expect(playAmounts("CREDIT", 0, 12_50)).toEqual({ stake: 0, payout: 12_50, net: 12_50 });
  for (const status of ["REFUND", "REJECT", "VOID"]) expect(playAmounts(status, 100_00, 250_00)).toEqual({ stake: 0, payout: 0, net: 0 });
});

const bet = { productId: "PRAGMATIC_SLOT", kind: "bet", txnId: "8812", roundId: "R-1", gameCode: "vs20sugarrush", bet: 10_00 };

test("a bet's replay is asked by the product, the member's game username and the bet", () => {
  expect(replayRequest(bet, "gz000123")).toEqual({ productId: "PRAGMATIC_SLOT", username: "gz000123", betId: "8812" });
});

test("PG Soft also needs the round as the parent bet and the game", () => {
  expect(replayRequest({ ...bet, productId: "PGSOFT", roundId: "1a2b-3c4d-106-0", gameCode: "lucky-neko" }, "gz000123")).toEqual({
    productId: "PGSOFT",
    username: "gz000123",
    betId: "8812",
    parentBetId: "1a2b-3c4d-106-0",
    gameCode: "lucky-neko",
  });
  expect(replayRequest({ ...bet, productId: "PGSOFT", roundId: null }, "gz000123")).toBeNull();
  expect(replayRequest({ ...bet, productId: "PGSOFT", gameCode: null }, "gz000123")).toBeNull();
});

test("there is no replay for the products AMB has none for, nor for anything but a stake", () => {
  for (const productId of ["SIMPLEPLAY", "AGGAME", "EVOPLAY", "ALLBET", "GOLDY"]) expect(replayRequest({ ...bet, productId }, "gz000123")).toBeNull();
  for (const kind of ["reward", "tip", "adjust"]) expect(replayRequest({ ...bet, kind }, "gz000123")).toBeNull();
  // A round's payout recorded under an id of its own: the round's bet has the replay.
  expect(replayRequest({ ...bet, bet: 0 }, "gz000123")).toBeNull();
});

test("a transaction's balance is the one before its first move and after its last, with what a take-back could not cover", () => {
  expect(
    balanceSpan([
      { amount: -100_00, shortfall: 0, balanceAfter: 900_00 },
      { amount: 250_00, shortfall: 0, balanceAfter: 1_150_00 },
    ]),
  ).toEqual({ before: 1_000_00, after: 1_150_00, shortfall: 0 });
  expect(balanceSpan([{ amount: -30_00, shortfall: 20_00, balanceAfter: 0 }])).toEqual({ before: 30_00, after: 0, shortfall: 20_00 });
  // Nothing moved (a stake the provider holds itself, a losing settle): no balance to show.
  expect(balanceSpan([])).toBeNull();
});

test("a bet or round number to find is trimmed and kept to 120 characters; blank is no search", () => {
  expect(betSearch("  8812-abc  ")).toBe("8812-abc");
  expect(betSearch("x".repeat(130))).toHaveLength(120);
  expect(betSearch("   ")).toBeNull();
  expect(betSearch(undefined)).toBeNull();
  expect(betSearch(42)).toBeNull();
});

test("the list can be narrowed to wins, bets still waiting, or stakes given back", () => {
  for (const f of ["all", "won", "open", "back"]) expect(isPlayFocus(f)).toBe(true);
  expect(isPlayFocus("lost")).toBe(false);
  expect(isPlayFocus(undefined)).toBe(false);
});
