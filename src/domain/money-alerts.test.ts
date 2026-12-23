import { describe, expect, test } from "vitest";
import { alertHref, freshAlerts, needsStaff, SEEN_KEEP, stillUp, type MoneyAlert } from "./money-alerts";

const alert = (kind: MoneyAlert["kind"], id: number, o: Partial<MoneyAlert> = {}): MoneyAlert => ({
  key: `${kind}:${id}`,
  kind,
  id,
  amount: 100_00,
  at: Date.UTC(2026, 11, 23, 7, 30),
  who: "สมชาย",
  gateway: null,
  bank: null,
  account: null,
  ...o,
});

describe("raising alerts for new deposits and withdrawals", () => {
  test("the first check of a session raises nothing: what already waits is on the screen; it is only learnt", () => {
    const items = [alert("deposit", 1), alert("withdrawal", 2)];
    expect(freshAlerts(null, items)).toEqual({ fresh: [], seen: ["deposit:1", "withdrawal:2"] });
  });

  test("later checks raise what was not seen before, newest first as the check sends them", () => {
    const r = freshAlerts(["deposit:1", "withdrawal:2"], [alert("withdrawal", 5), alert("deposit", 4), alert("deposit", 1), alert("withdrawal", 2)]);
    expect(r.fresh.map((a) => a.key)).toEqual(["withdrawal:5", "deposit:4"]);
    expect(r.seen).toEqual(["deposit:1", "withdrawal:2", "withdrawal:5", "deposit:4"]);
    // Nothing new: nothing raised, nothing learnt.
    expect(freshAlerts(r.seen, [alert("deposit", 4)])).toEqual({ fresh: [], seen: r.seen });
  });

  test("a deposit credited by itself after it waited is news of its own", () => {
    const r = freshAlerts(["deposit:7"], [alert("credited", 7)]);
    expect(r.fresh.map((a) => a.key)).toEqual(["credited:7"]);
  });

  test("the session keeps the newest keys it saw, not every key since the morning", () => {
    const many = Array.from({ length: SEEN_KEEP + 20 }, (_, i) => `deposit:${i}`);
    const r = freshAlerts(many, [alert("deposit", 99_999)]);
    expect(r.seen).toHaveLength(SEEN_KEEP);
    expect(r.seen.at(-1)).toBe("deposit:99999");
    expect(r.seen[0]).toBe("deposit:21");
  });
});

describe("taking alerts down", () => {
  test("an alert staff act on comes down once its item no longer waits, whoever handled it; a credited one stays for its time", () => {
    const shown = [alert("deposit", 1), alert("withdrawal", 2), alert("notice", 3), alert("credited", 4)];
    const after = stillUp(shown, [alert("withdrawal", 2)]);
    expect(after.map((a) => a.key)).toEqual(["withdrawal:2", "credited:4"]);
  });

  test("only a deposit credited by itself is news alone; the rest wait for staff", () => {
    expect(["deposit", "notice", "credited", "withdrawal"].map((k) => needsStaff(k as MoneyAlert["kind"]))).toEqual([true, true, false, true]);
  });
});

describe("where an alert leads", () => {
  test("to its list, opened on it: a deposit or withdrawal by its number in any status, money in from LINE by its amount among what waits", () => {
    expect(alertHref(alert("deposit", 12))).toBe("/deposits?view=all&q=DP12");
    expect(alertHref(alert("credited", 12))).toBe("/deposits?view=all&q=DP12");
    expect(alertHref(alert("withdrawal", 7))).toBe("/withdrawals?view=all&q=WD7");
    expect(alertHref(alert("notice", 3, { amount: 1_250_50 }))).toBe("/deposits?view=review&q=1250.50");
  });
});
