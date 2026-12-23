import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import type { Locale } from "./config";
import { formatDate, formatDateTime, formatDayMonth, formatMonth, formatStamp } from "./format";

/**
 * Browsers ship partial locale data: desktop Chrome formats Lao, Burmese, and Khmer dates in
 * English. A date rendered on the server and again in the browser must still come out identical,
 * or React throws a hydration error and the page shows English month names. So the formatter must
 * not depend on the runtime's locale data. Stub Intl.DateTimeFormat to always answer in English.
 */
const RealDTF = Intl.DateTimeFormat;
beforeAll(() => {
  // A plain function (not an arrow) so the code under test can still call it with `new`.
  vi.spyOn(Intl, "DateTimeFormat").mockImplementation(function (_locale?: unknown, options?: Intl.DateTimeFormatOptions) {
    return new RealDTF("en-US", options);
  } as unknown as typeof Intl.DateTimeFormat);
});
afterAll(() => vi.restoreAllMocks());

// 16 November 2026, 15:30 in Bangkok.
const nov16 = Date.UTC(2026, 10, 16, 8, 30);

const expected: Record<Locale, { short: string; long: string; dayMonth: string; month: string }> = {
  th: { short: "16 พ.ย. 69", long: "16 พฤศจิกายน 2569", dayMonth: "16 พ.ย.", month: "พฤศจิกายน 2569" },
  en: { short: "16 Nov 26", long: "16 November 2026", dayMonth: "16 Nov", month: "November 2026" },
  lo: { short: "16 ພ.ຈ. 26", long: "16 ພະຈິກ 2026", dayMonth: "16 ພ.ຈ.", month: "ພະຈິກ 2026" },
  my: { short: "16 နို 26", long: "16 နိုဝင်ဘာ 2026", dayMonth: "16 နို", month: "နိုဝင်ဘာ 2026" },
  km: { short: "16 វិច្ឆិកា 26", long: "16 វិច្ឆិកា 2026", dayMonth: "16 វិច្ឆិកា", month: "វិច្ឆិកា 2026" },
};

describe.each(Object.entries(expected))("%s dates", (lang, want) => {
  test("read the same without the runtime's locale data", () => {
    expect(formatDate(nov16, lang as Locale)).toBe(want.short);
    expect(formatDate(nov16, lang as Locale, "long")).toBe(want.long);
    expect(formatDayMonth(nov16, lang as Locale)).toBe(want.dayMonth);
    expect(formatMonth(nov16, lang as Locale)).toBe(want.month);
  });
});

test("dates and times are Bangkok time, whatever the machine's time zone", () => {
  // 00:30 on 1 January 2027 in Bangkok is still 31 December in UTC.
  const newYear = Date.UTC(2026, 11, 31, 17, 30);
  expect(formatDateTime(newYear, "en")).toBe("1 Jan 27 00:30:00");
  expect(formatDate(newYear, "th", "long")).toBe("1 มกราคม 2570");
  expect(formatMonth(newYear, "en")).toBe("January 2027");
});

test("a money record's moment: the date as a payment gateway writes it, to the second, in Bangkok time", () => {
  // 19:20:39 on 15 December 2026 in Bangkok
  expect(formatStamp(Date.UTC(2026, 11, 15, 12, 20, 39, 999))).toBe("2026-12-15 19:20:39");
  // the Christian year in every language, and a new day at midnight in Bangkok, not UTC
  expect(formatStamp(Date.UTC(2026, 11, 31, 17, 0, 5))).toBe("2027-01-01 00:00:05");
});
