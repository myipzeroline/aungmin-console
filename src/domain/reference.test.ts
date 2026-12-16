import { describe, expect, test } from "vitest";
import { legacyRef, readLegacyRef, readReference, requestRef, shortId } from "./reference";

describe("request numbers", () => {
  test("a request goes by its UUIDv7; one the code from before wrote, by its old name until it has one", () => {
    const ref = "01a2797b-47f7-7638-81ac-1095a01a6d6e";
    expect(requestRef("DP", 7, ref)).toBe(ref);
    expect(requestRef("DP", 7, null)).toBe("DP000007");
    expect(requestRef("WH", 12, undefined)).toBe("WH000012");
  });

  test("a long number by its head and tail where a list has no room; a short one whole", () => {
    expect(shortId("01a2797b-47f7-7638-81ac-1095a01a6d6e")).toBe("01a2…6d6e");
    expect(shortId("DP000123")).toBe("DP000123");
  });

  test("the old names: the row id, six digits at least", () => {
    expect(legacyRef("WD", 1234567)).toBe("WD1234567");
    expect(legacyRef("RD", 45)).toBe("RD000045");
  });

  test("an old name, however typed, is the request it named; anything else is none", () => {
    expect(readLegacyRef(" dp123 ")).toEqual({ kind: "DP", id: 123 });
    expect(readLegacyRef("WH000045")).toEqual({ kind: "WH", id: 45 });
    expect(readLegacyRef("RD1")).toEqual({ kind: "RD", id: 1 });
    expect(readLegacyRef("DP")).toBeNull();
    expect(readLegacyRef("TN2026-W50-1")).toBeNull();
    expect(readLegacyRef("01a2797b-47f7-7638-81ac-1095a01a6d6e")).toBeNull();
  });
});

describe("reading a reference staff paste into the lookup", () => {
  test("a UUID either way (a request number, a gateway reference, a compact order id) finds what is stored either way", () => {
    const id = "0193c2a1-5b7e-7f3a-9c1d-2e4f6a8b0c1d";
    expect(readReference(` ${id.toUpperCase()} `)).toEqual({
      query: id.toUpperCase(),
      forms: [id, "0193c2a15b7e7f3a9c1d2e4f6a8b0c1d"],
      refs: [id, "0193c2a15b7e7f3a9c1d2e4f6a8b0c1d"],
      legacy: null,
    });
  });

  test("an old name, however typed, opens that request and the lines written for it", () => {
    expect(readReference("dp123")).toMatchObject({ legacy: { kind: "DP", id: 123 }, refs: ["DP000123"] });
    expect(readReference(" WD000045 ")).toMatchObject({ query: "WD000045", legacy: { kind: "WD", id: 45 }, refs: ["WD000045"] });
  });

  test("an order id from before UUIDs is looked up as it is", () => {
    expect(readReference("pmmxk2wthd99a07ece96")).toEqual({
      query: "pmmxk2wthd99a07ece96",
      forms: ["pmmxk2wthd99a07ece96"],
      refs: ["pmmxk2wthd99a07ece96"],
      legacy: null,
    });
  });

  test("nothing typed is nothing to look up; a long paste is cut to what a reference can be", () => {
    expect(readReference("   ").query).toBe("");
    expect(readReference("x".repeat(200)).query).toHaveLength(80);
  });
});
