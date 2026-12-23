import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AGENT_STALE_MS, AGENT_WAIT_MS, agentReader, type AgentState } from "./transfer-agents";

/** A game's answer the test sends when it likes, and how many times the game was asked. */
function slowGame() {
  let asked = 0;
  let answer: (v: AgentState) => void = () => {};
  const read = () => {
    asked++;
    return new Promise<AgentState>((resolve) => {
      answer = resolve;
    });
  };
  return { read, asked: () => asked, answer: (v: AgentState) => answer(v) };
}

const T0 = Date.UTC(2026, 11, 23, 8, 0);
const full = { ok: true as const, balance: 50_000_00, credits: 5_000_00 };
const low = { ok: true as const, balance: 900_00, credits: 90_00 };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});
afterEach(() => vi.useRealTimers());

test("a fresh reading is shown as it is, without asking the game again", async () => {
  const game = slowGame();
  const credit = agentReader(game.read, () => true);
  const first = credit("pussy888", 20_000, T0);
  game.answer(full);
  expect(await first).toEqual(full);
  expect(await credit("pussy888", 20_000, T0 + 5_000)).toEqual(full);
  expect(game.asked()).toBe(1);
});

test("the first look waits for a slow game only so long, says it could not read, and the reading lands for the next look", async () => {
  const game = slowGame();
  const credit = agentReader(game.read, () => true);
  const first = credit("kiss918", 20_000, T0);
  await vi.advanceTimersByTimeAsync(AGENT_WAIT_MS);
  expect(await first).toEqual({ ok: false });
  game.answer(full);
  await vi.advanceTimersByTimeAsync(0);
  expect(await credit("kiss918", 20_000, T0 + AGENT_WAIT_MS + 1)).toEqual(full);
  expect(game.asked()).toBe(1);
});

test("an older reading is shown at once while a new one is asked; the next look gets the new one", async () => {
  const game = slowGame();
  const credit = agentReader(game.read, () => true);
  const first = credit("pussy888", 20_000, T0);
  game.answer(full);
  await first;
  // 30 seconds later: past the 20 the dashboard allows, well within the stale limit.
  expect(await credit("pussy888", 20_000, T0 + 30_000)).toEqual(full);
  expect(game.asked()).toBe(2);
  game.answer(low);
  await vi.advanceTimersByTimeAsync(0);
  expect(await credit("pussy888", 20_000, T0 + 31_000)).toEqual(low);
});

test("a reading older than the stale limit is not shown: the look waits for the game again", async () => {
  const game = slowGame();
  const credit = agentReader(game.read, () => true);
  const first = credit("pussy888", 20_000, T0);
  game.answer(full);
  await first;
  const later = credit("pussy888", 20_000, T0 + AGENT_STALE_MS + 1);
  game.answer(low);
  expect(await later).toEqual(low);
});

test("several screens looking at once ask the game once", async () => {
  const game = slowGame();
  const credit = agentReader(game.read, () => true);
  const looks = [credit("pussy888", 20_000, T0), credit("pussy888", 20_000, T0), credit("pussy888", 5_000, T0)];
  game.answer(full);
  expect(await Promise.all(looks)).toEqual([full, full, full]);
  expect(game.asked()).toBe(1);
});

test("a game not set up on this server has no reading at all", async () => {
  const game = slowGame();
  const credit = agentReader(game.read, () => false);
  expect(await credit("kiss918", 20_000, T0)).toBeNull();
  expect(game.asked()).toBe(0);
});
