import { beforeEach, describe, expect, test } from "vitest";
import { NO_LIMIT } from "@/domain/bet-limits";
import { q1, run } from "@/server/db";
import { hasTestDb, resetDb } from "@/test/db";
import { adminProduct, listGameProducts, saveProductBetLimit, type GameProductRow } from "./game-products";

const row = (over: Partial<GameProductRow>): GameProductRow => ({
  product_id: "PGSOFT",
  name: "PG Soft",
  grp: "slot",
  category: null,
  sort: 10,
  enabled: 1,
  available: 1,
  games: 5,
  synced_at: null,
  logo: null,
  icon: null,
  bet_limit: null,
  bet_limit_custom: null,
  auto_off_at: null,
  ...over,
});

test("a provider reads as switched off by the sync only while it is off with the sync's mark", () => {
  expect(adminProduct(row({ enabled: 0, auto_off_at: 5_000 })).autoOffAt).toBe(5_000);
  expect(adminProduct(row({ enabled: 0 })).autoOffAt).toBeNull();
  expect(adminProduct(row({ enabled: 1, auto_off_at: 5_000 })).autoOffAt).toBeNull();
});

test("a provider's bet-limit kind follows its own tab, not the one staff moved it to", () => {
  expect(adminProduct(row({ product_id: "SAGAME", grp: "casino", category: "card" }))).toMatchObject({ betLimitKind: "group", category: "card" });
  expect(adminProduct(row({ product_id: "PGSOFT", grp: "slot", category: "casino" }))).toMatchObject({ betLimitKind: null, category: "casino" });
  expect(adminProduct(row({ product_id: "SBO", grp: "sport" }))).toMatchObject({ betLimitKind: "custom" });
});

test("the stored setting reads back, and a malformed one as nothing set", () => {
  expect(adminProduct(row({ product_id: "SAGAME", grp: "casino", bet_limit: 3 })).betLimit).toEqual({ group: 3, custom: null });
  expect(adminProduct(row({ product_id: "UFABET", grp: "sport", bet_limit_custom: '{"min_bet":30,"max_bet":1000}' })).betLimit).toEqual({
    group: null,
    custom: { min_bet: 30, max_bet: 1000 },
  });
  expect(adminProduct(row({ bet_limit_custom: "{oops" })).betLimit).toEqual(NO_LIMIT);
});

// Needs a disposable database (TEST_DATABASE_URL, see src/test/db.ts).
describe.skipIf(!hasTestDb)("bet limits on MariaDB", () => {
  beforeEach(async () => {
    await resetDb();
    await run("DELETE FROM game_products");
    for (const [id, name, grp] of [
      ["SAGAME", "SA Gaming", "casino"],
      ["UFABET", "Ufabet+", "sport"],
      ["PGSOFT", "PG Soft", "slot"],
    ])
      await run("INSERT INTO game_products (product_id, name, grp) VALUES (?, ?, ?)", id, name, grp);
  });

  const stored = (id: string) =>
    q1<{ bet_limit: number | null; bet_limit_custom: string | null }>("SELECT bet_limit, bet_limit_custom FROM game_products WHERE product_id = ?", id);

  test("a live casino keeps a group, a sports product its amounts, and each reads back in the list", async () => {
    expect(await saveProductBetLimit("SAGAME", { group: "3" })).toEqual({ ok: true, name: "SA Gaming", before: NO_LIMIT, after: { group: 3, custom: null } });
    expect(await saveProductBetLimit("UFABET", { fields: { min_bet: "30", max_bet: "10,000" } })).toMatchObject({
      ok: true,
      after: { custom: { min_bet: 30, max_bet: 10000 } },
    });
    expect(await stored("SAGAME")).toEqual({ bet_limit: 3, bet_limit_custom: null });
    expect(await stored("UFABET")).toEqual({ bet_limit: null, bet_limit_custom: '{"min_bet":30,"max_bet":10000}' });
    const list = (await listGameProducts())!.map(adminProduct);
    expect(list.find((p) => p.id === "UFABET")!.betLimit).toEqual({ group: null, custom: { min_bet: 30, max_bet: 10000 } });
  });

  test("empty goes back to the provider's own limits and reports what was there", async () => {
    await saveProductBetLimit("SAGAME", { group: "2" });
    expect(await saveProductBetLimit("SAGAME", { group: "" })).toMatchObject({ ok: true, before: { group: 2 }, after: NO_LIMIT });
    expect(await stored("SAGAME")).toEqual({ bet_limit: null, bet_limit_custom: null });
  });

  test("refuses a provider that takes no limit, one that does not exist, and a bad amount, saving nothing", async () => {
    expect(await saveProductBetLimit("PGSOFT", { group: "1" })).toEqual({ ok: false, error: "unsupported" });
    expect(await saveProductBetLimit("NOPE", { group: "1" })).toEqual({ ok: false, error: "notFound" });
    expect(await saveProductBetLimit("UFABET", { fields: { min_bet: "500", max_bet: "100" } })).toMatchObject({ ok: false, error: "minMax" });
    expect(await stored("UFABET")).toEqual({ bet_limit: null, bet_limit_custom: null });
  });
});
