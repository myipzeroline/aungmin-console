import { describe, expect, test } from "vitest";
import { bangkokDay, DEFAULT_SEASONS, isDay, newYearAt, newYearOf, readSeasons, seasonNow } from "./seasons";

/** A moment given in Bangkok time (UTC+7). */
const bkk = (y: number, m: number, d: number, h = 12, min = 0) => Date.UTC(y, m - 1, d, h - 7, min);

describe("the holiday themes' days", () => {
  test("by default Christmas shows from 1 to 26 December, the New Year from 27 December to 5 January", () => {
    expect(DEFAULT_SEASONS).toEqual({ christmas: { on: true, from: "12-01", to: "12-26" }, newyear: { on: true, from: "12-27", to: "01-05" } });
  });

  test("the day is Bangkok's: 30 November at 17:00 UTC is already 1 December", () => {
    expect(bangkokDay(Date.UTC(2026, 10, 30, 17, 0))).toBe("12-01");
    expect(seasonNow(DEFAULT_SEASONS, Date.UTC(2026, 10, 30, 16, 59))).toBeNull();
    expect(seasonNow(DEFAULT_SEASONS, Date.UTC(2026, 10, 30, 17, 0))).toBe("christmas");
  });

  test("Christmas on its days, the New Year from 27 December over the turn of the year to 5 January", () => {
    expect(seasonNow(DEFAULT_SEASONS, bkk(2026, 12, 22))).toBe("christmas");
    expect(seasonNow(DEFAULT_SEASONS, bkk(2026, 12, 26, 23, 59))).toBe("christmas");
    expect(seasonNow(DEFAULT_SEASONS, bkk(2026, 12, 27, 0, 0))).toBe("newyear");
    expect(seasonNow(DEFAULT_SEASONS, bkk(2027, 1, 3))).toBe("newyear");
    expect(seasonNow(DEFAULT_SEASONS, bkk(2027, 1, 5, 23, 59))).toBe("newyear");
    expect(seasonNow(DEFAULT_SEASONS, bkk(2027, 1, 6, 0, 0))).toBeNull();
    expect(seasonNow(DEFAULT_SEASONS, bkk(2027, 7, 1))).toBeNull();
  });

  test("a holiday switched off never shows; where two spans meet, Christmas comes first", () => {
    const off = { ...DEFAULT_SEASONS, christmas: { ...DEFAULT_SEASONS.christmas, on: false } };
    expect(seasonNow(off, bkk(2026, 12, 22))).toBeNull();
    const overlap = { christmas: { on: true, from: "12-20", to: "12-31" }, newyear: { on: true, from: "12-25", to: "01-05" } };
    expect(seasonNow(overlap, bkk(2026, 12, 28))).toBe("christmas");
    expect(seasonNow(overlap, bkk(2027, 1, 2))).toBe("newyear");
  });

  test("a stored schedule is kept to real days; anything missing or wrong takes its default", () => {
    expect(isDay("02-29")).toBe(true);
    expect(isDay("02-30")).toBe(false);
    expect(isDay("04-31")).toBe(false);
    expect(isDay("13-01")).toBe(false);
    expect(isDay("1-5")).toBe(false);
    expect(readSeasons(undefined)).toEqual(DEFAULT_SEASONS);
    expect(readSeasons({ christmas: { on: false, from: "12-10", to: "02-30" } })).toEqual({
      christmas: { on: false, from: "12-10", to: "12-26" },
      newyear: DEFAULT_SEASONS.newyear,
    });
  });

  test("the New Year counts down to the coming year in December and greets the year begun in January", () => {
    expect(newYearOf(bkk(2026, 12, 22))).toBe(2027);
    expect(newYearOf(bkk(2026, 12, 31, 23, 59))).toBe(2027);
    expect(newYearOf(bkk(2027, 1, 1, 0, 0))).toBe(2027);
    expect(newYearAt(2027)).toBe(Date.UTC(2026, 11, 31, 17, 0));
  });
});
