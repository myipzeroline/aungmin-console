import { describe, expect, test } from "vitest";
import {
  ageOn,
  birthDateOk,
  birthdayProblem,
  birthdayWindowAt,
  bkkDay,
  bkkMinute,
  clockText,
  isBirthDate,
  nextBirthdayWindow,
  parseClock,
  streakBefore,
  streakProblem,
  streakSoFar,
  timeWindow,
  windowNextOpen,
  windowOpen,
} from "./promo-rules";

/** A moment given in Bangkok time (UTC+7). */
const bkk = (y: number, m: number, d: number, h = 12, min = 0) => Date.UTC(y, m - 1, d, h - 7, min);
const DAY = 86_400_000;

describe("a promotion's time of day (happy hour)", () => {
  test("times are read as HH:MM, minutes of Bangkok's day", () => {
    expect(parseClock("20:30")).toBe(1230);
    expect(parseClock("00:00")).toBe(0);
    expect(parseClock("24:00")).toBeNull();
    expect(parseClock("9:00")).toBeNull();
    expect(clockText(1230)).toBe("20:30");
    expect(bkkMinute(bkk(2026, 12, 22, 20, 30))).toBe(1230);
  });

  test("open from its start to (not at) its end; none set, or start equal to end, is all day", () => {
    const w = timeWindow(20 * 60, 22 * 60);
    expect(windowOpen(w, bkk(2026, 12, 22, 19, 59))).toBe(false);
    expect(windowOpen(w, bkk(2026, 12, 22, 20, 0))).toBe(true);
    expect(windowOpen(w, bkk(2026, 12, 22, 21, 59))).toBe(true);
    expect(windowOpen(w, bkk(2026, 12, 22, 22, 0))).toBe(false);
    expect(timeWindow(null, null)).toBeNull();
    expect(timeWindow(600, 600)).toBeNull();
    expect(windowOpen(null, bkk(2026, 12, 22, 3))).toBe(true);
  });

  test("a span may run past midnight, and the next opening is today's or tomorrow's", () => {
    const night = timeWindow(22 * 60, 2 * 60);
    expect(windowOpen(night, bkk(2026, 12, 22, 23, 30))).toBe(true);
    expect(windowOpen(night, bkk(2026, 12, 23, 1, 59))).toBe(true);
    expect(windowOpen(night, bkk(2026, 12, 23, 2, 0))).toBe(false);
    expect(windowNextOpen(night, bkk(2026, 12, 23, 9))).toBe(bkk(2026, 12, 23, 22));
    const evening = timeWindow(20 * 60, 22 * 60);
    expect(windowNextOpen(evening, bkk(2026, 12, 22, 23))).toBe(bkk(2026, 12, 23, 20));
    expect(windowNextOpen(evening, bkk(2026, 12, 22, 21))).toBeNull();
  });
});

describe("the member's birthday", () => {
  test("a real date that makes the member 18 to 100", () => {
    expect(isBirthDate("1990-02-29")).toBe(false);
    expect(isBirthDate("1992-02-29")).toBe(true);
    expect(ageOn("2000-12-23", bkk(2026, 12, 22))).toBe(25);
    expect(ageOn("2000-12-22", bkk(2026, 12, 22))).toBe(26);
    expect(birthDateOk("2010-01-01", bkk(2026, 12, 22))).toBe(false);
    expect(birthDateOk("1990-06-15", bkk(2026, 12, 22))).toBe(true);
    expect(birthDateOk("1900-06-15", bkk(2026, 12, 22))).toBe(false);
  });

  test("the day, the week from it, or the month; a week near the year's end runs into January", () => {
    expect(birthdayWindowAt("1990-12-22", "day", bkk(2026, 12, 22, 23, 59))).not.toBeNull();
    expect(birthdayWindowAt("1990-12-22", "day", bkk(2026, 12, 23, 0, 0))).toBeNull();
    const week = birthdayWindowAt("1990-12-28", "week", bkk(2027, 1, 3));
    expect(week && bkkDay(week.start)).toBe("2026-12-28");
    expect(birthdayWindowAt("1990-12-28", "week", bkk(2027, 1, 4))).toBeNull();
    expect(birthdayWindowAt("1990-12-05", "month", bkk(2026, 12, 31, 23, 59))).not.toBeNull();
    expect(birthdayWindowAt("1990-12-05", "month", bkk(2027, 1, 1, 0, 0))).toBeNull();
  });

  test("29 February is celebrated on 28 February in a year without one", () => {
    expect(birthdayWindowAt("1992-02-29", "day", bkk(2027, 2, 28))).not.toBeNull();
    expect(birthdayWindowAt("1992-02-29", "day", bkk(2028, 2, 29))).not.toBeNull();
    expect(birthdayWindowAt("1992-02-29", "day", bkk(2028, 2, 28))).toBeNull();
  });

  test("the next window is the open one, else this year's, else next year's", () => {
    expect(bkkDay(nextBirthdayWindow("1990-03-10", "day", bkk(2026, 12, 22)).start)).toBe("2027-03-10");
    expect(bkkDay(nextBirthdayWindow("1990-12-30", "day", bkk(2026, 12, 22)).start)).toBe("2026-12-30");
  });

  test("a birthday promotion needs the birthday, its window, the date entered 30 days ahead, and once a birthday", () => {
    const at = bkk(2026, 12, 22);
    const long = { birthDate: "1990-12-22", birthDateSetAt: bkk(2026, 1, 1) };
    expect(birthdayProblem({ birthDate: null, birthDateSetAt: null }, "day", null, at)).toBe("noBirthday");
    expect(birthdayProblem({ ...long, birthDate: "1990-12-25" }, "day", null, at)).toBe("notNow");
    expect(birthdayProblem({ ...long, birthDateSetAt: bkk(2026, 12, 1) }, "day", null, at)).toBe("tooLate");
    expect(birthdayProblem(long, "day", bkk(2026, 12, 22, 9), at)).toBe("claimed");
    expect(birthdayProblem(long, "day", bkk(2025, 12, 22), at)).toBeNull();
    expect(birthdayProblem(long, "day", null, at)).toBeNull();
  });
});

describe("a deposit streak", () => {
  const days = (...keys: string[]) => new Set(keys);
  const week = days("2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21");

  test("counts the days in a row up to yesterday, each with a credited deposit", () => {
    expect(streakBefore(week, bkk(2026, 12, 22))).toBe(6);
    expect(streakBefore(days("2026-12-21", "2026-12-19"), bkk(2026, 12, 22))).toBe(1);
    expect(streakBefore(days(), bkk(2026, 12, 22))).toBe(0);
    expect(streakSoFar(new Set([...week, "2026-12-22"]), bkk(2026, 12, 22))).toBe(7);
  });

  test("the 7th day's deposit takes it after six days in a row; once a streak", () => {
    expect(streakProblem(7, week, null, bkk(2026, 12, 22))).toBeNull();
    expect(streakProblem(7, week, null, bkk(2026, 12, 21))).toBe("short");
    // claimed on the 22nd: not again on the 23rd, though the days run on
    const longer = new Set([...week, "2026-12-22"]);
    expect(streakProblem(7, longer, bkk(2026, 12, 22, 20), bkk(2026, 12, 23))).toBe("claimed");
    // a whole new streak later, it pays again
    const next = new Set([...longer, "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28"]);
    expect(streakProblem(7, next, bkk(2026, 12, 22, 20), bkk(2026, 12, 29))).toBeNull();
    expect(DAY).toBe(86_400_000);
  });
});
