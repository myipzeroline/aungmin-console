import { afterEach, beforeEach, expect, test, vi } from "vitest";

/*
 * Asking AMB for the provider's replay of a member's bet: the transaction is the database's row a test hands
 * over, AMB is a stubbed fetch. Only the member's own transaction is looked up.
 */
let stored: Record<string, unknown> | undefined;
const asked: unknown[][] = [];
vi.mock("@/server/db", () => ({
  q: async () => [],
  q1: async (_sql: string, ...params: unknown[]) => {
    asked.push(params);
    return stored;
  },
}));

const { memberReplay } = await import("./game-play");

const fetch = vi.fn();
const pgBet = { product_id: "PGSOFT", txn_id: "9001", round_id: "1a2b-3c4d-106-0", game_code: "lucky-neko", kind: "bet", bet: 10_00 };

beforeEach(() => {
  stored = undefined;
  asked.length = 0;
  fetch.mockReset();
  vi.stubGlobal("fetch", fetch);
  vi.stubEnv("AMB_API_URL", "https://amb.test");
  vi.stubEnv("AMB_AGENT", "agent");
  vi.stubEnv("AMB_API_KEY", "key-123456");
  vi.stubEnv("AMB_USER_PREFIX", "gz");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("asks AMB for the member's own bet, by their game username, and gives the link", async () => {
  stored = pgBet;
  fetch.mockResolvedValue(Response.json({ code: 0, data: { url: "https://replay.test/pg?t=1" } }));
  expect(await memberReplay(123, 55)).toEqual({ ok: true, url: "https://replay.test/pg?t=1" });
  expect(asked[0]).toEqual([55, 123]);
  expect(fetch.mock.calls[0][0]).toBe(
    "https://amb.test/seamless/betTransactionReplay?productId=PGSOFT&username=gz000123&betId=9001&parentBetId=1a2b-3c4d-106-0&gameCode=lucky-neko",
  );
});

test("another member's or an unknown transaction is not found; a reward has no replay; nothing is asked of AMB", async () => {
  expect(await memberReplay(123, 55)).toEqual({ ok: false, error: "notFound" });
  stored = { ...pgBet, kind: "reward" };
  expect(await memberReplay(123, 55)).toEqual({ ok: false, error: "noReplay" });
  expect(fetch).not.toHaveBeenCalled();
});

test("says so when AMB is not set up on this server", async () => {
  stored = pgBet;
  vi.stubEnv("AMB_API_KEY", "");
  expect(await memberReplay(123, 55)).toEqual({ ok: false, error: "notReady" });
  expect(fetch).not.toHaveBeenCalled();
});

test("names this server's address when AMB refuses it, and keeps any other failure to the server log", async () => {
  stored = pgBet;
  fetch.mockResolvedValueOnce(Response.json({ code: 401, message: { message: "Unauthorized. Invalid IP: 203.0.113.9" } }, { status: 401 }));
  expect(await memberReplay(123, 55)).toEqual({ ok: false, error: "ipRefused", ip: "203.0.113.9" });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  fetch.mockResolvedValueOnce(Response.json({ code: 1004, message: "not found" }));
  expect(await memberReplay(123, 55)).toEqual({ ok: false, error: "api" });
  expect(log).toHaveBeenCalledTimes(1);
  log.mockRestore();
});
