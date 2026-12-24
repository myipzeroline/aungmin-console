import { expect, test } from "vitest";
import { bkkMs } from "@/core/rules/time";
import { bucketsOf, previousRange, rangeEdge, rangeFileName, rangeInputs, rangeParams, resolveRange, wholeDaysOf } from "./periods";

const now = bkkMs(2026, 11, 4, 12, 30);

test("today covers the Bangkok calendar day in hourly buckets", () => {
  const r = resolveRange({ period: "today" }, now)!;
  expect(r).toMatchObject({ from: "2026-11-04", to: "2026-11-04", startMs: bkkMs(2026, 11, 4), endMs: bkkMs(2026, 11, 5), bucket: "hour", days: 1 });
});

test("presets count today as the last day", () => {
  expect(resolveRange({ period: "7d" }, now)).toMatchObject({ from: "2026-10-29", to: "2026-11-04", days: 7, bucket: "day" });
  expect(resolveRange({ period: "30d" }, now)).toMatchObject({ from: "2026-10-06", to: "2026-11-04", days: 30 });
  expect(resolveRange({ period: "yesterday" }, now)).toMatchObject({ from: "2026-11-03", to: "2026-11-03", bucket: "hour" });
  expect(resolveRange({ period: "month" }, now)).toMatchObject({ from: "2026-11-01", to: "2026-11-04", days: 4 });
  expect(resolveRange({ period: "lastmonth" }, now)).toMatchObject({ from: "2026-10-01", to: "2026-10-31", days: 31 });
  // This year: 1 January to today, both counted (304 days to the end of October, 4 in November).
  expect(resolveRange({ period: "year" }, now)).toMatchObject({ from: "2026-01-01", to: "2026-11-04", days: 308, bucket: "day", period: "year" });
});

test("a report may open on a period of its own; a period picked, or a custom range, always wins", () => {
  expect(resolveRange({}, now, "year")).toMatchObject({ from: "2026-01-01", period: "year" });
  expect(resolveRange({}, now)).toMatchObject({ from: "2026-11-04", period: "today" });
  expect(resolveRange({ period: "7d" }, now, "year")).toMatchObject({ period: "7d" });
  expect(resolveRange({ from: "2026-10-01", to: "2026-10-03" }, now, "year")).toMatchObject({ period: "custom" });
});

test("a custom range is inclusive, validated, and capped at 366 days", () => {
  expect(resolveRange({ from: "2026-10-01", to: "2026-10-03" }, now)).toMatchObject({
    from: "2026-10-01",
    to: "2026-10-03",
    startMs: bkkMs(2026, 10, 1),
    endMs: bkkMs(2026, 10, 4),
    days: 3,
    bucket: "day",
  });
  expect(resolveRange({ from: "2026-10-03", to: "2026-10-01" }, now)).toBeNull();
  expect(resolveRange({ from: "2024-01-01", to: "2026-10-01" }, now)).toBeNull();
  expect(resolveRange({ from: "2026-13-01", to: "2026-10-01" }, now)).toBeNull();
  expect(resolveRange({ from: "x", to: "y" }, now)).toBeNull();
});

test("an unknown preset falls back to today", () => {
  expect(resolveRange({ period: "forever" }, now)).toMatchObject({ from: "2026-11-04", to: "2026-11-04" });
});

test("the previous range has the same length and ends where this one starts", () => {
  const p = previousRange(resolveRange({ period: "7d" }, now)!);
  expect(p).toMatchObject({ from: "2026-10-22", to: "2026-10-28", days: 7 });
});

test("buckets list every hour or day with its start time", () => {
  const hours = bucketsOf(resolveRange({ period: "today" }, now)!);
  expect(hours).toHaveLength(24);
  expect(hours[0]).toMatchObject({ key: Math.floor((bkkMs(2026, 11, 4) + 7 * 3_600_000) / 3_600_000), label: "00:00" });
  const days = bucketsOf(resolveRange({ period: "7d" }, now)!);
  expect(days).toHaveLength(7);
  expect(days[6].label).toBe("4 พ.ย.");
});

test("the ends of a custom range are days or minutes, Bangkok time; the end minute counts in full", () => {
  expect(rangeEdge("2026-11-04", "from")).toBe(bkkMs(2026, 11, 4));
  expect(rangeEdge("2026-11-04", "to")).toBe(bkkMs(2026, 11, 5));
  expect(rangeEdge("2026-11-04T08:00", "from")).toBe(bkkMs(2026, 11, 4, 8));
  expect(rangeEdge("2026-11-04T19:59", "to")).toBe(bkkMs(2026, 11, 4, 20));
  expect(rangeEdge("2026-02-30T10:00", "from")).toBeNull();
  expect(rangeEdge("2026-11-04T24:00", "from")).toBeNull();
  expect(rangeEdge("2026-11-04T7:59", "from")).toBeNull();
  expect(rangeEdge("2026-11-04T08:00:00", "from")).toBeNull();
  expect(rangeEdge(undefined, "to")).toBeNull();
});

test("a custom range to the minute: whole days or not, by the hour when it is a day or less", () => {
  expect(resolveRange({ from: "2026-11-04T08:00", to: "2026-11-04T19:59" }, now)).toMatchObject({
    from: "2026-11-04",
    to: "2026-11-04",
    startMs: bkkMs(2026, 11, 4, 8),
    endMs: bkkMs(2026, 11, 4, 20),
    days: 1,
    bucket: "hour",
    period: "custom",
    whole: false,
  });
  // 00:00 to 23:59 is the day itself, as the day alone is.
  expect(resolveRange({ from: "2026-11-04T00:00", to: "2026-11-04T23:59" }, now)).toEqual(resolveRange({ from: "2026-11-04", to: "2026-11-04" }, now));
  expect(resolveRange({ from: "2026-11-04", to: "2026-11-04" }, now)).toMatchObject({ whole: true });
  expect(resolveRange({ period: "7d" }, now)).toMatchObject({ whole: true });
  // A night: two days touched, twelve hours long.
  expect(resolveRange({ from: "2026-11-03T20:00", to: "2026-11-04T07:59" }, now)).toMatchObject({ from: "2026-11-03", to: "2026-11-04", days: 2, bucket: "hour", whole: false });
  // A day and a minute mix; longer than a day goes by the day.
  expect(resolveRange({ from: "2026-11-01", to: "2026-11-04T12:00" }, now)).toMatchObject({ startMs: bkkMs(2026, 11, 1), endMs: bkkMs(2026, 11, 4, 12, 1), days: 4, bucket: "day" });
  expect(resolveRange({ from: "2026-11-04T08:00", to: "2026-11-04T08:00" }, now)).toMatchObject({ endMs: bkkMs(2026, 11, 4, 8, 1) });
});

test("a custom range to the minute is refused backwards, unreadable or over 366 days", () => {
  expect(resolveRange({ from: "2026-11-04T08:01", to: "2026-11-04T08:00" }, now)).toBeNull();
  expect(resolveRange({ from: "2026-11-04T08:00", to: "2026-11-04 09:00" }, now)).toBeNull();
  expect(resolveRange({ from: "2025-11-04T08:00", to: "2026-11-05T07:59" }, now)).not.toBeNull();
  expect(resolveRange({ from: "2025-11-04T08:00", to: "2026-11-05T08:00" }, now)).toBeNull();
});

test("the range before part of a day is the same hours the day before; before a night, the night before", () => {
  expect(previousRange(resolveRange({ from: "2026-11-04T08:00", to: "2026-11-04T19:59" }, now)!)).toMatchObject({
    startMs: bkkMs(2026, 11, 3, 8),
    endMs: bkkMs(2026, 11, 3, 20),
    whole: false,
  });
  expect(previousRange(resolveRange({ from: "2026-11-03T20:00", to: "2026-11-04T07:59" }, now)!)).toMatchObject({ startMs: bkkMs(2026, 11, 2, 20), endMs: bkkMs(2026, 11, 3, 8) });
});

test("a range that starts or ends within an hour or a day has that hour or day as its first or last bucket", () => {
  const hours = bucketsOf(resolveRange({ from: "2026-11-04T08:30", to: "2026-11-04T10:14" }, now)!);
  expect(hours.map((b) => b.label)).toEqual(["08:00", "09:00", "10:00"]);
  expect(hours[0]).toMatchObject({ startMs: bkkMs(2026, 11, 4, 8), key: Math.floor((bkkMs(2026, 11, 4, 8) + 7 * 3_600_000) / 3_600_000) });
  expect(bucketsOf(resolveRange({ from: "2026-11-01T12:00", to: "2026-11-03T06:00" }, now)!).map((b) => b.label)).toEqual(["1 พ.ย.", "2 พ.ย.", "3 พ.ย."]);
});

test("a range in an address, a file name and the form's fields; the address gives the same range back", () => {
  const part = resolveRange({ from: "2026-11-04T08:00", to: "2026-11-04T19:59" }, now)!;
  expect(rangeParams(part)).toEqual({ from: "2026-11-04T08:00", to: "2026-11-04T19:59" });
  expect(rangeFileName(part)).toBe("2026-11-04-0800-2026-11-04-1959");
  expect(rangeInputs(part)).toEqual({ from: "2026-11-04T08:00", to: "2026-11-04T19:59" });
  expect(resolveRange(rangeParams(part), now)).toEqual(part);
  const days = resolveRange({ from: "2026-11-01T00:00", to: "2026-11-03T23:59" }, now)!;
  expect(rangeParams(days)).toEqual({ from: "2026-11-01", to: "2026-11-03" });
  expect(rangeFileName(days)).toBe("2026-11-01-2026-11-03");
  const today = resolveRange({ period: "today" }, now)!;
  expect(rangeParams(today)).toEqual({ period: "today" });
  expect(rangeInputs(today)).toEqual({ from: "2026-11-04T00:00", to: "2026-11-04T23:59" });
});

test("the whole days inside a range, for figures kept per day only", () => {
  expect(wholeDaysOf(resolveRange({ period: "7d" }, now)!)).toEqual({ from: "2026-10-29", to: "2026-11-04" });
  expect(wholeDaysOf(resolveRange({ from: "2026-11-01T12:00", to: "2026-11-04T06:00" }, now)!)).toEqual({ from: "2026-11-02", to: "2026-11-03" });
  expect(wholeDaysOf(resolveRange({ from: "2026-11-03T00:00", to: "2026-11-04T07:59" }, now)!)).toEqual({ from: "2026-11-03", to: "2026-11-03" });
  expect(wholeDaysOf(resolveRange({ from: "2026-11-04T08:00", to: "2026-11-04T19:59" }, now)!)).toBeNull();
});
