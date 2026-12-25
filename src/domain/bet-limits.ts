/**
 * Bet limits a provider is opened with (AMB SuperAPI's /seamless/logIn), as staff set them per provider on
 * the games page. Live casinos take one of the limit groups AMB lists for them (`limit`, from
 * /seamless/betLimitsV2); the sports products AMB names take a custom bet-limit row (`betLimit`) whose
 * fields depend on the product. Nothing set: the provider's own defaults (`betLimit: []`, no `limit`). Pure.
 *
 * The member site keeps a copy of this file (aungmin-app src/lib/bet-limits.ts) to build the login request;
 * change both together.
 */
import { defaultCategory, isCategory } from "./game-products";

/** The amounts a custom bet limit can carry, in baht (limit_num_ticket is a number of tickets). */
export const BET_FIELDS = [
  "min_bet",
  "max_bet",
  "max_bet_per_match",
  "draw_max_bet",
  "limit_num_ticket",
  "min_bet_step",
  "max_bet_step",
  "max_bet_per_match_step",
] as const;
export type BetField = (typeof BET_FIELDS)[number];
export const isBetField = (v: unknown): v is BetField => (BET_FIELDS as readonly unknown[]).includes(v);

const SPORT_ROW: readonly BetField[] = ["min_bet", "max_bet", "max_bet_per_match"];

/** The products AMB lets set a custom bet limit, and the fields each one takes (AMB: custom bet-limit config). */
export const CUSTOM_LIMIT_PRODUCTS: Readonly<Record<string, readonly BetField[]>> = {
  LALIKA: SPORT_ROW,
  AFB1188: SPORT_ROW,
  SABASPORTS: SPORT_ROW,
  SBO: SPORT_ROW,
  AMBSPORTBOOK: SPORT_ROW,
  GA28: ["max_bet", "draw_max_bet", "limit_num_ticket"],
  MUAYPAKYOK: ["min_bet", "max_bet", "max_bet_per_match", "min_bet_step", "max_bet_step", "max_bet_per_match_step"],
  UFABET: ["min_bet", "max_bet"],
  UMBET: ["max_bet", "max_bet_per_match"],
};

/** Fields that may stay empty, sent as null: AMB's own GA28 example sends `limit_num_ticket: null` (no cap). */
const OPTIONAL: Readonly<Record<string, readonly BetField[]>> = { GA28: ["limit_num_ticket"] };

/** AMB Sportbook has no "all markets" code: its limit goes once for each market it lists. */
const AMBSPORTBOOK_MARKETS = [1, 2, 3, 5, 7, 8, 9, 10, 11] as const;

/** The highest amount accepted in a field (baht), and the highest limit-group number. */
export const MAX_AMOUNT = 100_000_000;
export const MAX_GROUP = 9999;

const MUAY: readonly [number, number] = [10, 1000];
/** The ranges AMB documents for some products' fields (baht); a login with anything outside them fails. */
const RANGES: Readonly<Record<string, Partial<Record<BetField, readonly [number, number]>>>> = {
  MUAYPAKYOK: { min_bet: MUAY, max_bet: MUAY, max_bet_per_match: MUAY, min_bet_step: MUAY, max_bet_step: MUAY, max_bet_per_match_step: MUAY },
  UMBET: { max_bet: [1, 850_000], max_bet_per_match: [1, 944_440] },
};

export interface FieldRule {
  field: BetField;
  /** may stay empty (no cap) */
  optional: boolean;
  min: number;
  max: number;
}

/** The fields of a product's custom limit, in the order AMB lists them; none for other products. */
export function customFields(productId: string): FieldRule[] {
  return (CUSTOM_LIMIT_PRODUCTS[productId] ?? []).map((field) => {
    const [min, max] = RANGES[productId]?.[field] ?? [1, MAX_AMOUNT];
    return { field, optional: OPTIONAL[productId]?.includes(field) ?? false, min, max };
  });
}

export type CustomLimit = Partial<Record<BetField, number>>;

/** A provider's setting: a live casino's group, a sports product's amounts, or neither (the provider's defaults). */
export interface BetLimitSetting {
  group: number | null;
  custom: CustomLimit | null;
}

export const NO_LIMIT: BetLimitSetting = { group: null, custom: null };
export const hasBetLimit = (s: BetLimitSetting) => s.group !== null || s.custom !== null;
/** The same group and the same amounts, whatever order the amounts were written in. */
export const sameBetLimit = (a: BetLimitSetting, b: BetLimitSetting) =>
  a.group === b.group && (a.custom === null) === (b.custom === null) && BET_FIELDS.every((f) => a.custom?.[f] === b.custom?.[f]);

/** How a provider takes a bet limit: by group (live casino), by amounts (the sports products above), or not at all. */
export type BetLimitKind = "group" | "custom";

/**
 * `grp` is the tab the catalog sync filed the provider under (game_products.grp), else the product list's:
 * its own, never the one staff moved it to, so a live casino stays one wherever members see it. The back
 * office (to offer the form) and the member site (to send the limit) decide the same way.
 */
export function betLimitKind(productId: string, grp: unknown): BetLimitKind | null {
  if (CUSTOM_LIMIT_PRODUCTS[productId]) return "custom";
  return (isCategory(grp) ? grp : defaultCategory(productId)) === "casino" ? "group" : null;
}

const isWhole = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n);

/** The setting as stored (game_products.bet_limit, .bet_limit_custom), anything malformed read as nothing set. */
export function readBetLimit(group: unknown, custom: unknown): BetLimitSetting {
  const g = typeof group === "string" ? Number(group) : group;
  let fields: CustomLimit | null = null;
  if (typeof custom === "string" && custom) {
    try {
      const raw: unknown = JSON.parse(custom);
      const picked: CustomLimit = {};
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        for (const f of BET_FIELDS) {
          const v = (raw as Record<string, unknown>)[f];
          if (isWhole(v) && v > 0) picked[f] = v;
        }
      }
      fields = Object.keys(picked).length ? picked : null;
    } catch {
      fields = null;
    }
  }
  return { group: isWhole(g) && g > 0 && g <= MAX_GROUP ? g : null, custom: fields };
}

/** The two columns a setting is stored in; readBetLimit reads them back. */
export function storedBetLimit(s: BetLimitSetting): { group: number | null; custom: string | null } {
  return { group: s.group, custom: s.custom ? JSON.stringify(s.custom) : null };
}

export type BetLimitInput = { group?: string; fields?: Partial<Record<BetField, string>> };
export type BetLimitProblem = "group" | "amount" | "range" | "missing" | "minMax";

/** Whole baht, with or without thousands separators: "10000", "10,000". */
const AMOUNT = /^(\d+|\d{1,3}(,\d{3})+)$/;

/**
 * Staff's form, checked: a group number 1–9999 (empty: the provider's default), or every amount the product
 * requires, each whole baht within the range AMB allows for it (customFields), minimums not above maximums
 * (all empty: the default).
 */
export function parseBetLimit(
  productId: string,
  kind: BetLimitKind,
  input: BetLimitInput,
): { ok: true; value: BetLimitSetting } | { ok: false; error: BetLimitProblem; field?: BetField } {
  if (kind === "group") {
    const text = (input.group ?? "").trim();
    if (text === "") return { ok: true, value: NO_LIMIT };
    const n = Number(text);
    if (!/^\d+$/.test(text) || n < 1 || n > MAX_GROUP) return { ok: false, error: "group" };
    return { ok: true, value: { group: n, custom: null } };
  }
  const texts = customFields(productId).map((rule) => [rule, (input.fields?.[rule.field] ?? "").trim()] as const);
  if (texts.every(([, t]) => t === "")) return { ok: true, value: NO_LIMIT };
  const custom: CustomLimit = {};
  for (const [{ field, optional, min, max }, t] of texts) {
    if (t === "") {
      if (optional) continue;
      return { ok: false, error: "missing", field };
    }
    const n = Number(t.replace(/,/g, ""));
    if (!AMOUNT.test(t) || !Number.isSafeInteger(n) || n < 1) return { ok: false, error: "amount", field };
    if (n < min || n > max) return { ok: false, error: "range", field };
    custom[field] = n;
  }
  if (custom.min_bet !== undefined && custom.max_bet !== undefined && custom.min_bet > custom.max_bet) return { ok: false, error: "minMax", field: "min_bet" };
  if (custom.min_bet_step !== undefined && custom.max_bet_step !== undefined && custom.min_bet_step > custom.max_bet_step)
    return { ok: false, error: "minMax", field: "min_bet_step" };
  return { ok: true, value: { group: null, custom } };
}

export type LoginBetLimit = { limit?: number; betLimit: Record<string, number | null>[] };

/**
 * What AMB's logIn takes for this provider and setting. `kind` is the provider's (betLimitKind): a setting
 * of another kind, left from before its tab changed, is not sent, just as the back office no longer shows it.
 */
export function loginBetLimit(productId: string, kind: BetLimitKind | null, setting: BetLimitSetting): LoginBetLimit {
  if (kind === "group") return setting.group !== null ? { limit: setting.group, betLimit: [] } : { betLimit: [] };
  const rules = customFields(productId);
  const c = setting.custom;
  if (kind !== "custom" || !rules.length || !c || !rules.every((r) => r.optional || c[r.field] !== undefined)) return { betLimit: [] };
  const amounts = Object.fromEntries(rules.map((r) => [r.field, c[r.field] ?? null]));
  switch (productId) {
    case "AMBSPORTBOOK":
      return { betLimit: AMBSPORTBOOK_MARKETS.map((market_type) => ({ sport_type: 0, market_type, ...amounts })) };
    case "LALIKA":
    case "AFB1188":
    case "SABASPORTS":
    case "SBO":
    case "MUAYPAKYOK":
      return { betLimit: [{ sport_type: 0, market_type: 0, ...amounts }] };
    default:
      return { betLimit: [amounts] };
  }
}
