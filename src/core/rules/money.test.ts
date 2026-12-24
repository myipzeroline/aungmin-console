import { describe, expect, test } from "vitest";
import { formatBaht, formatCompactBaht, satangOfTyped } from "./money";

describe("formatBaht", () => {
  test("always shows two decimals by default", () => {
    expect(formatBaht(500000)).toBe("5,000.00");
    expect(formatBaht(500037)).toBe("5,000.37");
    expect(formatBaht(-1234)).toBe("-12.34");
    expect(formatBaht(0)).toBe("0.00");
  });
  test("auto drops .00 on whole baht", () => {
    expect(formatBaht(500000, { decimals: "auto" })).toBe("5,000");
    expect(formatBaht(500037, { decimals: "auto" })).toBe("5,000.37");
  });
  test("sign adds a plus to positive amounts", () => {
    expect(formatBaht(1500, { sign: true })).toBe("+15.00");
    expect(formatBaht(-1500, { sign: true })).toBe("-15.00");
  });
});

describe("formatCompactBaht", () => {
  test("keeps small amounts in full and compacts large ones", () => {
    expect(formatCompactBaht(0)).toBe("0");
    expect(formatCompactBaht(950_00)).toBe("950");
    expect(formatCompactBaht(9_999_00)).toBe("9,999");
    expect(formatCompactBaht(10_000_00)).toBe("10K");
    expect(formatCompactBaht(12_940_00)).toBe("12.9K");
    expect(formatCompactBaht(1_250_000_00)).toBe("1.25M");
    expect(formatCompactBaht(125_000_000_00)).toBe("125M");
  });

  test("never shows 1,000K and keeps the sign", () => {
    expect(formatCompactBaht(999_960_00)).toBe("1M");
    expect(formatCompactBaht(-45_000_00)).toBe("-45K");
    expect(formatCompactBaht(-12_34)).toBe("-12");
  });
});

describe("formatCompactBaht in the hundreds of millions", () => {
  test("keeps the zeros of a whole number of millions", () => {
    expect(formatCompactBaht(100_000_000_00)).toBe("100M");
    expect(formatCompactBaht(250_000_000_00)).toBe("250M");
    expect(formatCompactBaht(-1_000_000_000_00)).toBe("-1000M");
    expect(formatCompactBaht(10_000_000_00)).toBe("10M");
    expect(formatCompactBaht(10_000_00)).toBe("10K");
  });
});

describe("satangOfTyped", () => {
  test("baht as staff type them, exactly, without floating-point slips", () => {
    expect(satangOfTyped("10")).toBe(1_000);
    expect(satangOfTyped("1.1")).toBe(110);
    expect(satangOfTyped(" ฿1,500.05 ")).toBe(150_005);
    expect(satangOfTyped(10.5)).toBe(1_050);
    expect(satangOfTyped("0")).toBe(0);
  });
  test("anything else is refused", () => {
    for (const v of ["", "abc", "-5", "1.234", "1e3", "1.", ".5", null, undefined, {}]) expect(satangOfTyped(v), String(v)).toBeNull();
  });
});
