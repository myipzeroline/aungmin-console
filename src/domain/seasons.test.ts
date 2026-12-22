import { describe, expect, test } from "vitest";
import { bangkokDay, comingNewYear, DEFAULT_SEASONS, holidayThemeNow, isDay, newYearAt, newYearOf, readSeasons, SEASON_THEMES, seasonNow, seasonOfTheme } from "./seasons";

/** A moment given in Bangkok time (UTC+7). */
const bkk = (y: number, m: number, d: number, h = 12, min = 0) => Date.UTC(y, m - 1, d, h - 7, min);

describe("the holiday themes' days", () => {
  test("by default Christmas shows from 1 to 26 December, the New Year from 27 December to 5 January, each in its first look", () => {
    expect(DEFAULT_SEASONS).toEqual({
      christmas: { on: true, from: "12-01", to: "12-26", theme: "christmas" },
      newyear: { on: true, from: "12-27", to: "01-05", theme: "newyear" },
    });
    expect(SEASON_THEMES).toEqual({ christmas: ["christmas", "frost"], newyear: ["newyear", "gala"] });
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
    const overlap = { christmas: { ...DEFAULT_SEASONS.christmas, from: "12-20", to: "12-31" }, newyear: { ...DEFAULT_SEASONS.newyear, from: "12-25" } };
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
      christmas: { on: false, from: "12-10", to: "12-26", theme: "christmas" },
      newyear: DEFAULT_SEASONS.newyear,
    });
  });

  test("each holiday shows the look staff chose, only one of its own (another holiday's look takes its first)", () => {
    const stored = readSeasons({ christmas: { theme: "frost" }, newyear: { theme: "frost" } });
    expect(stored.christmas.theme).toBe("frost");
    expect(stored.newyear.theme).toBe("newyear");
    const chosen = { christmas: { ...DEFAULT_SEASONS.christmas, theme: "frost" as const }, newyear: { ...DEFAULT_SEASONS.newyear, theme: "gala" as const } };
    expect(holidayThemeNow(chosen, bkk(2026, 12, 22))).toBe("frost");
    expect(holidayThemeNow(chosen, bkk(2026, 12, 31))).toBe("gala");
    expect(holidayThemeNow(chosen, bkk(2027, 3, 1))).toBeNull();
    expect(seasonOfTheme("gala")).toBe("newyear");
    expect(seasonOfTheme("frost")).toBe("christmas");
    expect(seasonOfTheme("galaxy")).toBeNull();
  });

  test("the New Year counts down to the coming year in December and greets the year begun in January", () => {
    expect(newYearOf(bkk(2026, 12, 22))).toBe(2027);
    expect(newYearOf(bkk(2026, 12, 31, 23, 59))).toBe(2027);
    expect(newYearOf(bkk(2027, 1, 1, 0, 0))).toBe(2027);
    expect(newYearAt(2027)).toBe(Date.UTC(2026, 11, 31, 17, 0));
    // the back office names the New Year it will greet next
    expect(comingNewYear(bkk(2026, 12, 22))).toBe(2027);
    expect(comingNewYear(bkk(2027, 1, 3))).toBe(2027);
    expect(comingNewYear(bkk(2027, 6, 1))).toBe(2028);
  });
});
