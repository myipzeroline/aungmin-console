import { beforeEach, describe, expect, test, vi } from "vitest";
import { AmbError } from "@/server/amb";
import { q, q1, run } from "@/server/db";
import { hasTestDb, resetDb } from "@/test/db";
import { looksLikeOutage, switchesAfterSync, syncCatalog, syncDue } from "./game-sync";
import { setProductsEnabled } from "./game-products";

const amb = vi.hoisted(() => ({ products: vi.fn(), games: vi.fn() }));
vi.mock("@/server/amb", async (original) => ({
  ...(await original<typeof import("@/server/amb")>()),
  ambProducts: amb.products,
  ambGames: amb.games,
}));

const day = 86_400_000;
const hour = 3_600_000;

test("a sync is due without a successful one in 24 hours", () => {
  expect([syncDue(null, day), syncDue(1, day), syncDue(1, day + 1)]).toEqual([true, false, true]);
});

test("after an attempt that brought no games, the next one waits an hour", () => {
  expect([syncDue(null, hour, 1), syncDue(null, hour + 1, 1), syncDue(1, day + 1, day)]).toEqual([false, true, false]);
});

test("more than half the products failing is taken for an outage", () => {
  expect([looksLikeOutage(26, 102), looksLikeOutage(51, 102), looksLikeOutage(52, 102), looksLikeOutage(1, 1)]).toEqual([false, false, true, true]);
});

test("the sync switches off what failed while on, and back on only what it switched off itself", () => {
  const rows = [
    { product_id: "JILI", enabled: 1, auto_off_at: null },
    { product_id: "CQ9", enabled: 0, auto_off_at: 1_000 },
    { product_id: "SLOTXO", enabled: 0, auto_off_at: null },
    { product_id: "PGSOFT", enabled: 0, auto_off_at: 1_000 },
    { product_id: "JOKER", enabled: 0, auto_off_at: null },
    { product_id: "SPADE", enabled: 1, auto_off_at: null },
  ];
  // CQ9 is off already (kept from when it was first switched off), SLOTXO is off by staff.
  expect(switchesAfterSync(rows, ["JILI", "CQ9", "SLOTXO"], ["PGSOFT", "JOKER", "SPADE"])).toEqual({ closed: ["JILI"], reopened: ["PGSOFT"] });
  expect(switchesAfterSync(rows, [], [])).toEqual({ closed: [], reopened: [] });
});

// Needs a disposable database (TEST_DATABASE_URL, see src/test/db.ts).
describe.skipIf(!hasTestDb)("catalog sync on MariaDB", () => {
  beforeEach(async () => {
    await resetDb();
    await run("DELETE FROM game_catalog");
    await run("DELETE FROM game_products");
    amb.products.mockResolvedValue(["PGSOFT", "JILI"]);
    amb.games.mockImplementation(async (id: string) => [{ code: `${id}-1`, name: "Sugar Rush", type: "SLOT" }]);
  });

  test("keeps staff's switch, tab and logo, and marks what is no longer offered", async () => {
    await syncCatalog(1_000);
    await run("UPDATE game_products SET enabled = 0, category = 'card', logo = 'game-a.webp' WHERE product_id = 'PGSOFT'");
    amb.products.mockResolvedValue(["PGSOFT"]);
    await syncCatalog(2_000);
    expect(await q("SELECT product_id, enabled, available, category, grp, logo, games FROM game_products ORDER BY product_id")).toMatchObject([
      { product_id: "JILI", available: 0 },
      { product_id: "PGSOFT", enabled: 0, available: 1, category: "card", grp: "slot", logo: "game-a.webp", games: 1 },
    ]);
    expect(await q("SELECT code, search FROM game_catalog WHERE product_id = 'PGSOFT'")).toEqual([{ code: "PGSOFT-1", search: "sugarrushpgsoft1" }]);
  });

  test("marks a product synced only when its games arrived", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    amb.games.mockImplementation(async (id: string) => {
      if (id === "JILI") throw new Error("401");
      return [{ code: "g" }];
    });
    // Not the aggregator's answer (a plain error): nothing is switched off for it.
    expect(await syncCatalog(5_000)).toEqual({ products: 2, games: 1, failed: ["JILI"], refusedIp: null, closed: [], reopened: [], held: false });
    expect((await q1<{ synced_at: number | null }>("SELECT synced_at FROM game_products WHERE product_id = 'JILI'"))!.synced_at).toBeNull();
  });

  const five = ["PGSOFT", "JILI", "SLOTXO", "JOKER", "CQ9"];
  const state = (id: string) =>
    q1<{ enabled: number; auto_off_at: number | null; games: number }>("SELECT enabled, auto_off_at, games FROM game_products WHERE product_id = ?", id);
  const failing = (...down: string[]) =>
    amb.games.mockImplementation(async (id: string) => {
      if (down.includes(id)) throw new AmbError("AMB /seamless/games failed: HTTP 500, code -");
      return [{ code: `${id}-1` }];
    });

  test("switches off a provider whose games cannot be fetched, and back on with the sync that gets them", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    amb.products.mockResolvedValue(five);
    await syncCatalog(1_000);
    // The audit log is the member site's table: no reset empties it.
    const seen = Number((await q1<{ id: number | null }>("SELECT MAX(id) AS id FROM audit_log"))?.id ?? 0);
    failing("JILI");
    expect(await syncCatalog(2_000)).toMatchObject({ failed: ["JILI"], closed: ["JILI"], reopened: [], held: false });
    // Its games from the last sync stay, but members no longer see them.
    expect(await state("JILI")).toEqual({ enabled: 0, auto_off_at: 2_000, games: 1 });
    expect(await syncCatalog(3_000)).toMatchObject({ failed: ["JILI"], closed: [], reopened: [] });
    expect(await state("JILI")).toMatchObject({ enabled: 0, auto_off_at: 2_000 });
    failing();
    expect(await syncCatalog(4_000)).toMatchObject({ failed: [], closed: [], reopened: ["JILI"] });
    expect(await state("JILI")).toMatchObject({ enabled: 1, auto_off_at: null });
    expect(await q("SELECT actor_id, detail FROM audit_log WHERE id > ? AND target = 'product:JILI' ORDER BY id", seen)).toEqual([
      { actor_id: null, detail: '{"enabled":false,"auto":"syncFailed"}' },
      { actor_id: null, detail: '{"enabled":true,"auto":"synced"}' },
    ]);
  });

  test("never switches on what staff switched off, and staff's switch replaces the sync's", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    amb.products.mockResolvedValue(five);
    await syncCatalog(1_000);
    await run("UPDATE game_products SET enabled = 0 WHERE product_id = 'SLOTXO'");
    failing("JILI", "SLOTXO");
    expect(await syncCatalog(2_000)).toMatchObject({ closed: ["JILI"] });
    expect(await state("SLOTXO")).toMatchObject({ enabled: 0, auto_off_at: null });
    // Staff keep JILI off: switching it off again takes the sync's mark away.
    expect(await setProductsEnabled(["JILI", "SLOTXO"], false)).toEqual(["JILI"]);
    failing();
    expect(await syncCatalog(3_000)).toMatchObject({ reopened: [] });
    expect([await state("JILI"), await state("SLOTXO")]).toMatchObject([
      { enabled: 0, auto_off_at: null },
      { enabled: 0, auto_off_at: null },
    ]);
  });

  test("switches nothing off when most products fail, or for a refused server address", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    amb.products.mockResolvedValue(five);
    failing("JILI", "SLOTXO", "JOKER");
    expect(await syncCatalog(1_000)).toMatchObject({ closed: [], held: true });
    amb.games.mockImplementation(async (id: string) => {
      if (id === "JILI") throw new AmbError("AMB /seamless/games failed: HTTP 401, code -", "203.0.113.9");
      return [{ code: `${id}-1` }];
    });
    expect(await syncCatalog(2_000)).toMatchObject({ failed: ["JILI"], refusedIp: "203.0.113.9", closed: [], held: false });
    expect(await q("SELECT product_id FROM game_products WHERE enabled = 0")).toEqual([]);
  });

  test("changes nothing when the aggregator lists no products", async () => {
    await syncCatalog(1_000);
    amb.products.mockResolvedValue([]);
    await expect(syncCatalog(2_000)).rejects.toThrow("no products");
    expect(await q("SELECT product_id FROM game_products WHERE available = 1")).toHaveLength(2);
  });
});
