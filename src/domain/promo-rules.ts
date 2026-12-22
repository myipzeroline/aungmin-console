/*
 * The conditions a promotion may carry besides its bonus, judged alike by both sites (the member site holds the
 * same file, its src/lib/promo-rules.ts: change both together). Times are Bangkok's, and a deposit is judged as
 * of the moment the member made it.
 *
 * - A time of day (happy hour): open from `from` to `to`, minutes of the day; a span may run past midnight
 *   (22:00 to 02:00).
 * - The member's birthday: on the day, the week from it, or the month it falls in. Once a birthday, and only
 *   with the birthday entered at least 30 days before its window opens (no typing a date to claim at once).
 * - A deposit streak: the deposit that makes `days` days in a row, each day with a credited deposit; once a
 *   streak (another full streak earns it again).
 */
const BANGKOK = 7 * 3_600_000;
const DAY = 86_400_000;
const MINUTE = 60_000;
const pad = (n: number) => String(n).padStart(2, "0");

export const BIRTHDAY_SCOPES = ["day", "week", "month"] as const;
export type BirthdayScope = (typeof BIRTHDAY_SCOPES)[number];
export const isBirthdayScope = (v: unknown): v is BirthdayScope => (BIRTHDAY_SCOPES as readonly unknown[]).includes(v);

/** How many days before its window opens a birthday must have been entered. */
export const BIRTHDAY_NOTICE_DAYS = 30;
/** The youngest and oldest a member's birthday may make them. */
export const MIN_AGE = 18;
export const MAX_AGE = 100;
/** A streak promotion's length in days. */
export const STREAK_MIN = 2;
export const STREAK_MAX = 30;

/** Bangkok's day of a moment, "YYYY-MM-DD". */
export const bkkDay = (ms: number) => new Date(ms + BANGKOK).toISOString().slice(0, 10);
/** The first moment of a Bangkok day. */
export const bkkDayStart = (day: string) => Date.parse(`${day}T00:00:00Z`) - BANGKOK;
/** Minutes past midnight in Bangkok. */
export const bkkMinute = (ms: number) => Math.floor(((((ms + BANGKOK) % DAY) + DAY) % DAY) / MINUTE);

/** "20:30" as 1230 (minutes of the day); anything else null. */
export function parseClock(v: unknown): number | null {
  const m = typeof v === "string" ? /^([01]\d|2[0-3]):([0-5]\d)$/.exec(v.trim()) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
export const clockText = (minute: number) => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;

/** A promotion's time of day, or null for all day (none set, or a span that opens and closes at once). */
export function timeWindow(from: number | null | undefined, to: number | null | undefined): { from: number; to: number } | null {
  if (from === null || from === undefined || to === null || to === undefined) return null;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= 1440 || to < 0 || to >= 1440 || from === to) return null;
  return { from, to };
}

/** Whether a promotion with this time of day is open at `at` (always, without one). */
export function windowOpen(w: { from: number; to: number } | null, at: number): boolean {
  if (!w) return true;
  const m = bkkMinute(at);
  return w.from < w.to ? m >= w.from && m < w.to : m >= w.from || m < w.to;
}

/** The next moment it opens after `at`, or null while it is open (or has no time of day). */
export function windowNextOpen(w: { from: number; to: number } | null, at: number): number | null {
  if (!w || windowOpen(w, at)) return null;
  const opening = bkkDayStart(bkkDay(at)) + w.from * MINUTE;
  return opening > at ? opening : opening + DAY;
}

const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** A real date, "YYYY-MM-DD". */
export function isBirthDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** Whole years of age on Bangkok's day at `at`. */
export function ageOn(birthDate: string, at: number): number {
  const [y, m, d] = birthDate.split("-").map(Number);
  const [ty, tm, td] = bkkDay(at).split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

/** A birthday a member may enter: a real date that makes them 18 to 100. */
export const birthDateOk = (v: unknown, at: number): v is string => isBirthDate(v) && ageOn(v, at) >= MIN_AGE && ageOn(v, at) <= MAX_AGE;

/** The birthday's window in `year`: [start, end). 29 February falls on 28 February in a year without one. */
function windowIn(birthDate: string, scope: BirthdayScope, year: number): { start: number; end: number } {
  const [, m, d] = birthDate.split("-").map(Number);
  if (scope === "month") {
    const start = bkkDayStart(`${year}-${pad(m)}-01`);
    return { start, end: bkkDayStart(m === 12 ? `${year + 1}-01-01` : `${year}-${pad(m + 1)}-01`) };
  }
  const day = m === 2 && d === 29 && !leap(year) ? 28 : d;
  const start = bkkDayStart(`${year}-${pad(m)}-${pad(day)}`);
  return { start, end: start + (scope === "day" ? 1 : 7) * DAY };
}

/** The member's birthday window `at` falls in, or null (a week from 28 December runs into January). */
export function birthdayWindowAt(birthDate: string, scope: BirthdayScope, at: number): { start: number; end: number } | null {
  const year = Number(bkkDay(at).slice(0, 4));
  for (const y of [year, year - 1]) {
    const w = windowIn(birthDate, scope, y);
    if (at >= w.start && at < w.end) return w;
  }
  return null;
}

/** The member's next birthday window from `at` (the one open now, if any). */
export function nextBirthdayWindow(birthDate: string, scope: BirthdayScope, at: number): { start: number; end: number } {
  const open = birthdayWindowAt(birthDate, scope, at);
  if (open) return open;
  const year = Number(bkkDay(at).slice(0, 4));
  const w = windowIn(birthDate, scope, year);
  return w.start > at ? w : windowIn(birthDate, scope, year + 1);
}

export type BirthdayProblem = "noBirthday" | "notNow" | "tooLate" | "claimed";

/**
 * Why a birthday promotion can't go with a deposit made at `at`, or null. `lastClaimAt`: when the member last made
 * a deposit that took this promotion (null: never).
 */
export function birthdayProblem(
  member: { birthDate: string | null; birthDateSetAt: number | null },
  scope: BirthdayScope,
  lastClaimAt: number | null,
  at: number,
): BirthdayProblem | null {
  if (!member.birthDate || !isBirthDate(member.birthDate)) return "noBirthday";
  const w = birthdayWindowAt(member.birthDate, scope, at);
  if (!w) return "notNow";
  if (member.birthDateSetAt === null || member.birthDateSetAt > w.start - BIRTHDAY_NOTICE_DAYS * DAY) return "tooLate";
  if (lastClaimAt !== null && lastClaimAt >= w.start) return "claimed";
  return null;
}

/** How many days in a row, up to yesterday, each had a credited deposit (`depositDays`: Bangkok days). */
export function streakBefore(depositDays: ReadonlySet<string>, at: number): number {
  let n = 0;
  for (let day = bkkDayStart(bkkDay(at)) - DAY; n < 366 && depositDays.has(bkkDay(day)); day -= DAY) n++;
  return n;
}

/**
 * Why a streak promotion can't go with a deposit made at `at`, or null: it needs `days − 1` days in a row before
 * today, each with a credited deposit, and no claim of it within the streak.
 */
export function streakProblem(days: number, depositDays: ReadonlySet<string>, lastClaimAt: number | null, at: number): "short" | "claimed" | null {
  if (streakBefore(depositDays, at) < days - 1) return "short";
  if (lastClaimAt !== null && lastClaimAt >= bkkDayStart(bkkDay(at)) - (days - 1) * DAY) return "claimed";
  return null;
}

/** The days of a streak so far, as the member sees it: the days in a row before today, and today if deposited. */
export const streakSoFar = (depositDays: ReadonlySet<string>, at: number) => streakBefore(depositDays, at) + (depositDays.has(bkkDay(at)) ? 1 : 0);
