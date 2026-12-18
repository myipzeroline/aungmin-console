import { describe, expect, test } from "vitest";
import { betLimitKind, customFields, hasBetLimit, loginBetLimit, NO_LIMIT, parseBetLimit, readBetLimit, sameBetLimit, storedBetLimit } from "./bet-limits";

describe("bet limits a provider is opened with", () => {
  test("live casinos take a limit group, the sports products AMB names take amounts, the rest take nothing", () => {
    expect(betLimitKind("SAGAME", "casino")).toBe("group");
    expect(betLimitKind("SBO", "sport")).toBe("custom");
    expect(betLimitKind("UFABET", "sport")).toBe("custom");
    expect(betLimitKind("PGSOFT", "slot")).toBeNull();
    expect(betLimitKind("KENO", "lotto")).toBeNull();
  });

  test("the tab the sync filed a provider under decides, else the product list's", () => {
    expect(betLimitKind("SAGAME", null)).toBe("group");
    expect(betLimitKind("MINILUCK", "casino")).toBe("group");
    expect(betLimitKind("MINILUCK", "slot")).toBeNull();
    expect(betLimitKind("SBO", "casino")).toBe("custom");
  });

  test("each product's fields, which may be left empty, and the range AMB documents for them", () => {
    expect(customFields("UFABET")).toEqual([
      { field: "min_bet", optional: false, min: 1, max: 100_000_000 },
      { field: "max_bet", optional: false, min: 1, max: 100_000_000 },
    ]);
    expect(customFields("GA28").find((f) => f.field === "limit_num_ticket")).toMatchObject({ optional: true });
    expect(customFields("MUAYPAKYOK").every((f) => f.min === 10 && f.max === 1000)).toBe(true);
    expect(customFields("UMBET")).toMatchObject([
      { field: "max_bet", max: 850_000 },
      { field: "max_bet_per_match", max: 944_440 },
    ]);
    expect(customFields("PGSOFT")).toEqual([]);
  });

  test("a group is a whole number from 1 to 9999; empty is the provider's default", () => {
    expect(parseBetLimit("SAGAME", "group", { group: "" })).toEqual({ ok: true, value: NO_LIMIT });
    expect(parseBetLimit("SAGAME", "group", { group: " 3 " })).toEqual({ ok: true, value: { group: 3, custom: null } });
    expect(parseBetLimit("SAGAME", "group", { group: "0" })).toMatchObject({ ok: false, error: "group" });
    expect(parseBetLimit("SAGAME", "group", { group: "2.5" })).toMatchObject({ ok: false, error: "group" });
    expect(parseBetLimit("SAGAME", "group", { group: "10000" })).toMatchObject({ ok: false, error: "group" });
  });

  test("amounts: every field the product needs, whole baht, minimum not above maximum; all empty is the default", () => {
    expect(parseBetLimit("UFABET", "custom", { fields: {} })).toEqual({ ok: true, value: NO_LIMIT });
    expect(parseBetLimit("UFABET", "custom", { fields: { min_bet: "30", max_bet: "10,000" } })).toEqual({
      ok: true,
      value: { group: null, custom: { min_bet: 30, max_bet: 10000 } },
    });
    expect(parseBetLimit("UFABET", "custom", { fields: { min_bet: "30" } })).toMatchObject({ ok: false, error: "missing", field: "max_bet" });
    expect(parseBetLimit("UFABET", "custom", { fields: { min_bet: "5.5", max_bet: "100" } })).toMatchObject({ ok: false, error: "amount", field: "min_bet" });
    expect(parseBetLimit("UFABET", "custom", { fields: { min_bet: "500", max_bet: "100" } })).toMatchObject({ ok: false, error: "minMax" });
    expect(parseBetLimit("SBO", "custom", { fields: { min_bet: "5", max_bet: "500", max_bet_per_match: "0" } })).toMatchObject({ ok: false, error: "amount" });
  });

  test("thousands separators only where they belong", () => {
    expect(parseBetLimit("UFABET", "custom", { fields: { min_bet: "30", max_bet: "1,000,000" } })).toMatchObject({ ok: true });
    expect(parseBetLimit("UFABET", "custom", { fields: { min_bet: "30", max_bet: "1,0,0" } })).toMatchObject({ ok: false, error: "amount", field: "max_bet" });
    expect(parseBetLimit("UFABET", "custom", { fields: { min_bet: "-5", max_bet: "100" } })).toMatchObject({ ok: false, error: "amount", field: "min_bet" });
  });

  test("amounts outside what AMB documents for the product are refused before a login could fail on them", () => {
    const muay = { min_bet: "10", max_bet: "1000", max_bet_per_match: "1000", min_bet_step: "10", max_bet_step: "1000", max_bet_per_match_step: "1000" };
    expect(parseBetLimit("MUAYPAKYOK", "custom", { fields: muay })).toMatchObject({ ok: true });
    expect(parseBetLimit("MUAYPAKYOK", "custom", { fields: { ...muay, max_bet: "1001" } })).toMatchObject({ ok: false, error: "range", field: "max_bet" });
    expect(parseBetLimit("MUAYPAKYOK", "custom", { fields: { ...muay, min_bet: "5" } })).toMatchObject({ ok: false, error: "range", field: "min_bet" });
    expect(parseBetLimit("UMBET", "custom", { fields: { max_bet: "850001", max_bet_per_match: "900000" } })).toMatchObject({
      ok: false,
      error: "range",
      field: "max_bet",
    });
    expect(parseBetLimit("UFABET", "custom", { fields: { min_bet: "30", max_bet: "100000001" } })).toMatchObject({
      ok: false,
      error: "range",
      field: "max_bet",
    });
  });

  test("GA28's ticket count may stay empty: no cap, sent as null the way AMB's example does", () => {
    const parsed = parseBetLimit("GA28", "custom", { fields: { max_bet: "500", draw_max_bet: "500", limit_num_ticket: "" } });
    expect(parsed).toEqual({ ok: true, value: { group: null, custom: { max_bet: 500, draw_max_bet: 500 } } });
    expect(loginBetLimit("GA28", "custom", (parsed as { value: Parameters<typeof loginBetLimit>[2] }).value)).toEqual({
      betLimit: [{ max_bet: 500, draw_max_bet: 500, limit_num_ticket: null }],
    });
    expect(parseBetLimit("GA28", "custom", { fields: { limit_num_ticket: "10" } })).toMatchObject({ ok: false, error: "missing", field: "max_bet" });
  });

  test("the login request: a group as `limit`; amounts in each product's own row; nothing set sends an empty list", () => {
    expect(loginBetLimit("SAGAME", "group", { group: 2, custom: null })).toEqual({ limit: 2, betLimit: [] });
    expect(loginBetLimit("PGSOFT", null, NO_LIMIT)).toEqual({ betLimit: [] });
    expect(loginBetLimit("UFABET", "custom", { group: null, custom: { min_bet: 30, max_bet: 10000 } })).toEqual({
      betLimit: [{ min_bet: 30, max_bet: 10000 }],
    });
    expect(loginBetLimit("SBO", "custom", { group: null, custom: { min_bet: 5, max_bet: 500, max_bet_per_match: 100000 } })).toEqual({
      betLimit: [{ sport_type: 0, market_type: 0, min_bet: 5, max_bet: 500, max_bet_per_match: 100000 }],
    });
    expect(loginBetLimit("GA28", "custom", { group: null, custom: { max_bet: 500, draw_max_bet: 500, limit_num_ticket: 10 } })).toEqual({
      betLimit: [{ max_bet: 500, draw_max_bet: 500, limit_num_ticket: 10 }],
    });
  });

  test("a setting of another kind than the provider takes is not sent", () => {
    expect(loginBetLimit("MINILUCK", null, { group: 2, custom: null })).toEqual({ betLimit: [] });
    expect(loginBetLimit("SAGAME", "group", { group: null, custom: { min_bet: 30, max_bet: 10000 } })).toEqual({ betLimit: [] });
    expect(loginBetLimit("UFABET", "custom", { group: 2, custom: null })).toEqual({ betLimit: [] });
  });

  test("AMB Sportbook has no all-markets code, so its limit goes once per market", () => {
    const { betLimit } = loginBetLimit("AMBSPORTBOOK", "custom", { group: null, custom: { min_bet: 10, max_bet: 1000, max_bet_per_match: 5000 } });
    expect(betLimit.map((r) => r.market_type)).toEqual([1, 2, 3, 5, 7, 8, 9, 10, 11]);
    expect(betLimit.every((r) => r.sport_type === 0 && r.min_bet === 10 && r.max_bet === 1000 && r.max_bet_per_match === 5000)).toBe(true);
  });

  test("a stored setting with a missing field is not sent half-made", () => {
    expect(loginBetLimit("UFABET", "custom", { group: null, custom: { min_bet: 30 } })).toEqual({ betLimit: [] });
    expect(loginBetLimit("GA28", "custom", { group: null, custom: { max_bet: 500, limit_num_ticket: 10 } })).toEqual({ betLimit: [] });
  });

  test("what the table stores reads back, and anything malformed reads as nothing set", () => {
    expect(readBetLimit(3, null)).toEqual({ group: 3, custom: null });
    expect(readBetLimit("3", null)).toEqual({ group: 3, custom: null });
    expect(readBetLimit(null, '{"min_bet":30,"max_bet":10000}')).toEqual({ group: null, custom: { min_bet: 30, max_bet: 10000 } });
    expect(readBetLimit(0, "not json")).toEqual(NO_LIMIT);
    expect(readBetLimit(null, '{"min_bet":-5,"evil":1}')).toEqual(NO_LIMIT);
    expect(readBetLimit(null, "null")).toEqual(NO_LIMIT);
    expect(readBetLimit(null, "[30]")).toEqual(NO_LIMIT);
  });

  test("a setting is stored in two columns and reads back the same", () => {
    const amounts = { group: null, custom: { min_bet: 30, max_bet: 10000 } };
    expect(storedBetLimit(amounts)).toEqual({ group: null, custom: '{"min_bet":30,"max_bet":10000}' });
    expect(readBetLimit(storedBetLimit(amounts).group, storedBetLimit(amounts).custom)).toEqual(amounts);
    expect(storedBetLimit({ group: 4, custom: null })).toEqual({ group: 4, custom: null });
    expect(storedBetLimit(NO_LIMIT)).toEqual({ group: null, custom: null });
  });

  test("a provider has a limit when a group or amounts are set", () => {
    expect([hasBetLimit(NO_LIMIT), hasBetLimit({ group: 1, custom: null }), hasBetLimit({ group: null, custom: { max_bet: 5 } })]).toEqual([false, true, true]);
  });

  test("two settings are the same with the same group and amounts, in any order", () => {
    expect(sameBetLimit({ group: null, custom: { min_bet: 1, max_bet: 5 } }, { group: null, custom: { max_bet: 5, min_bet: 1 } })).toBe(true);
    expect(sameBetLimit({ group: null, custom: { min_bet: 1, max_bet: 5 } }, { group: null, custom: { min_bet: 1, max_bet: 6 } })).toBe(false);
    expect(sameBetLimit({ group: 2, custom: null }, { group: 3, custom: null })).toBe(false);
    expect(sameBetLimit(NO_LIMIT, { group: null, custom: {} })).toBe(false);
    expect(sameBetLimit(NO_LIMIT, { group: null, custom: null })).toBe(true);
  });
});
