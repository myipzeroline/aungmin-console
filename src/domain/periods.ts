import { BKK_OFFSET_MS, DAY, HOUR, MINUTE, addDays, bkkParts, dayKey, dayStartMs, minuteKey, parseDayKey, parseMinuteKey } from "@/core/rules/time";

/**
 * Ranges for the dashboards, reports and lists, in Bangkok time: a preset of whole calendar days, or a custom
 * range to the minute. A custom range's last minute counts in full: 08:00 to 19:59 is 08:00:00 up to 20:00:00,
 * and 00:00 to 23:59 is the whole day.
 */
export const PERIODS = [{ id: "today" }, { id: "yesterday" }, { id: "7d" }, { id: "30d" }, { id: "month" }, { id: "lastmonth" }, { id: "year" }] as const;

export type PeriodId = (typeof PERIODS)[number]["id"];

export interface DateRange {
  /** the first and the last Bangkok day the range touches (inclusive day keys) */
  from: string;
  to: string;
  startMs: number;
  /** exclusive */
  endMs: number;
  /** calendar days touched */
  days: number;
  /** hours for a range of a day or less, days for a longer one */
  bucket: "hour" | "day";
  period: PeriodId | "custom";
  /** starts and ends at Bangkok midnight: whole days, as the day summaries keep them */
  whole: boolean;
}

const KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_DAYS = 366;

function validKey(key: string | undefined): key is string {
  const m = key ? KEY.exec(key) : null;
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

/**
 * One end of a custom range as an address carries it, as epoch ms (the end exclusive): a day ("YYYY-MM-DD",
 * from its first minute, or to the end of its last) or a minute ("YYYY-MM-DDTHH:MM", the value of an
 * `<input type="datetime-local">`; the end minute counted in full). Null when it is neither.
 */
export function rangeEdge(value: string | undefined, side: "from" | "to"): number | null {
  if (!value) return null;
  if (validKey(value)) return dayStartMs(side === "to" ? addDays(value, 1) : value);
  const ms = parseMinuteKey(value);
  return ms === null ? null : side === "to" ? ms + MINUTE : ms;
}

function make(startMs: number, endMs: number, period: DateRange["period"]): DateRange {
  const from = dayKey(startMs);
  const to = dayKey(endMs - 1);
  const dayEnd = dayStartMs(addDays(to, 1));
  return {
    from,
    to,
    startMs,
    endMs,
    days: Math.round((dayEnd - dayStartMs(from)) / DAY),
    bucket: endMs - startMs <= DAY ? "hour" : "day",
    period,
    whole: startMs === dayStartMs(from) && endMs === dayEnd,
  };
}

/** Whole days `from` to `to` (inclusive day keys). */
const ofDays = (from: string, to: string, period: DateRange["period"]) => make(dayStartMs(from), dayStartMs(addDays(to, 1)), period);

/**
 * The range asked for: a custom one (from–to, days or minutes, at most 366 days), or a preset. `opening`: the
 * preset to use when neither was picked (a report that opens on a period of its own, such as the monthly
 * summary on this year); today otherwise. Null for a custom range that is not one (unreadable, backwards, too
 * long).
 */
export function resolveRange(input: { period?: string; from?: string; to?: string }, now: number, opening?: PeriodId): DateRange | null {
  if (input.from !== undefined || input.to !== undefined) {
    const start = rangeEdge(input.from, "from");
    const end = rangeEdge(input.to, "to");
    if (start === null || end === null || start >= end || end - start > MAX_DAYS * DAY) return null;
    return make(start, end, "custom");
  }
  const today = dayKey(now);
  const p = bkkParts(now);
  switch (input.period ?? opening) {
    case "yesterday":
      return ofDays(addDays(today, -1), addDays(today, -1), "yesterday");
    case "7d":
      return ofDays(addDays(today, -6), today, "7d");
    case "30d":
      return ofDays(addDays(today, -29), today, "30d");
    case "month":
      return ofDays(`${p.y}-${String(p.m).padStart(2, "0")}-01`, today, "month");
    case "lastmonth": {
      const first = `${p.y}-${String(p.m).padStart(2, "0")}-01`;
      const lastDay = addDays(first, -1);
      const { y, m } = parseDayKey(lastDay);
      return ofDays(`${y}-${String(m).padStart(2, "0")}-01`, lastDay, "lastmonth");
    }
    case "year":
      return ofDays(`${p.y}-01-01`, today, "year");
    default:
      return ofDays(today, today, "today");
  }
}

/**
 * The range to compare this one with: as many whole days earlier as it is long. Days: the days right before
 * it; part of a day: the same hours the day before.
 */
export function previousRange(r: DateRange): DateRange {
  const shift = Math.ceil((r.endMs - r.startMs) / DAY) * DAY;
  return make(r.startMs - shift, r.endMs - shift, r.period);
}

/** The range's ends as an address and the audit log carry them: its days when it is whole days, else its first and last minute. */
export function rangeEnds(r: DateRange): { from: string; to: string } {
  return r.whole ? { from: r.from, to: r.to } : { from: minuteKey(r.startMs), to: minuteKey(r.endMs - MINUTE) };
}

/** The range's ends as `<input type="datetime-local">` values: its first minute and its last. */
export function rangeInputs(r: DateRange): { from: string; to: string } {
  return { from: minuteKey(r.startMs), to: minuteKey(r.endMs - MINUTE) };
}

/** The range in an address: its preset, or its custom ends. */
export function rangeParams(r: DateRange): Record<string, string> {
  return r.period === "custom" ? rangeEnds(r) : { period: r.period };
}

/** The range in a file name: "2026-12-01-2026-12-05", or to the minute "2026-12-24-0800-2026-12-24-1959". */
export function rangeFileName(r: DateRange): string {
  const { from, to } = rangeEnds(r);
  return `${from}-${to}`.replace(/T(\d{2}):(\d{2})/g, "-$1$2");
}

/** The whole Bangkok days inside the range (for figures kept per day only), or null when it has none. */
export function wholeDaysOf(r: DateRange): { from: string; to: string } | null {
  const from = r.startMs === dayStartMs(r.from) ? r.from : addDays(r.from, 1);
  const to = r.endMs === dayStartMs(addDays(r.to, 1)) ? r.to : addDays(r.to, -1);
  return from <= to ? { from, to } : null;
}

/** SQL bucket expression for an epoch-ms column: Bangkok hour or day number. */
export function bucketSql(r: DateRange, column: string): string {
  if (!/^[a-z_.]+$/.test(column)) throw new Error("bad column");
  return `((${column} + ${BKK_OFFSET_MS}) DIV ${r.bucket === "hour" ? HOUR : DAY})`;
}

const MONTHS_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/**
 * Every bucket the range touches, with the key bucketSql produces, its start and a short label (Thai unless
 * `dayLabel` is given). A range that starts or ends within an hour or day has that hour or day as its first or
 * last bucket.
 */
export function bucketsOf(r: DateRange, dayLabel?: (startMs: number) => string): { key: number; startMs: number; label: string }[] {
  const size = r.bucket === "hour" ? HOUR : DAY;
  const out: { key: number; startMs: number; label: string }[] = [];
  for (let t = Math.floor((r.startMs + BKK_OFFSET_MS) / size) * size - BKK_OFFSET_MS; t < r.endMs; t += size) {
    const p = bkkParts(t);
    out.push({
      key: Math.floor((t + BKK_OFFSET_MS) / size),
      startMs: t,
      label: r.bucket === "hour" ? `${String(p.hh).padStart(2, "0")}:00` : dayLabel ? dayLabel(t) : `${p.d} ${MONTHS_SHORT[p.m - 1]}`,
    });
  }
  return out;
}
