import { describe, expect, test } from "vitest";
import { addFunnels, byResult, CHANNELS, cleanCode, EMPTY_FUNNEL, readCampaign, shareOf, STAGES, suggestCode } from "./campaigns";

describe("campaign links", () => {
  test("a code is 2 to 24 capitals, digits and inner dashes; links are case-blind", () => {
    expect(cleanCode("fb-dec")).toBe("FB-DEC");
    expect(cleanCode(" TT2027 ")).toBe("TT2027");
    expect(cleanCode("A")).toBeNull();
    expect(cleanCode("-FB")).toBeNull();
    expect(cleanCode("FB-")).toBeNull();
    expect(cleanCode("FB DEC")).toBeNull();
    expect(cleanCode("ฟบ")).toBeNull();
    expect(cleanCode("A".repeat(24))).toBe("A".repeat(24));
    expect(cleanCode("A".repeat(25))).toBeNull();
  });

  test("a suggested code starts with the channel's prefix and is a valid code", () => {
    let i = 0;
    const seq = () => [0, 0.5, 0.99, 0.25][i++ % 4];
    const code = suggestCode("facebook", seq);
    expect(code).toMatch(/^FB-[A-Z2-9]{4}$/);
    for (const channel of CHANNELS) expect(cleanCode(suggestCode(channel)), channel).not.toBeNull();
  });

  test("a campaign needs a name, a known channel and a code; the note is optional", () => {
    expect(readCampaign({ name: "  Facebook  ธันวา ", channel: "facebook", code: "fb-dec", note: "" })).toEqual({
      ok: true,
      value: { name: "Facebook ธันวา", channel: "facebook", code: "FB-DEC", note: null },
    });
    expect(readCampaign({ name: "", channel: "facebook", code: "FB" })).toEqual({ ok: false, field: "name" });
    expect(readCampaign({ name: "x", channel: "myspace", code: "FB" })).toEqual({ ok: false, field: "channel" });
    expect(readCampaign({ name: "x", channel: "line", code: "!" })).toEqual({ ok: false, field: "code" });
    expect(readCampaign({ name: "x", channel: "line", code: "LN", note: "n".repeat(201) })).toEqual({ ok: false, field: "note" });
  });
});

describe("the funnel", () => {
  test("its stages run sign-up, bank account, first deposit, repeat deposit", () => {
    expect(STAGES).toEqual(["signups", "bound", "firstDeposit", "repeat"]);
  });

  test("funnels add up stage by stage, and a stage is read as a share of the sign-ups", () => {
    const a = { signups: 10, bound: 6, firstDeposit: 4, repeat: 2, deposited: 150_000 };
    const b = { signups: 5, bound: 1, firstDeposit: 1, repeat: 0, deposited: 30_000 };
    expect(addFunnels(a, b)).toEqual({ signups: 15, bound: 7, firstDeposit: 5, repeat: 2, deposited: 180_000 });
    expect(addFunnels(EMPTY_FUNNEL, a)).toEqual(a);
    expect(shareOf(4, 10)).toBe(0.4);
    expect(shareOf(0, 0)).toBeNull();
  });

  test("what brought depositors comes first, then repeat depositors, then sign-ups", () => {
    const row = (id: string, signups: number, firstDeposit: number, repeat: number) => ({ id, funnel: { signups, bound: 0, firstDeposit, repeat, deposited: 0 } });
    expect(byResult([row("a", 50, 2, 0), row("b", 10, 5, 1), row("c", 20, 5, 3), row("d", 30, 2, 0)]).map((r) => r.id)).toEqual(["c", "b", "a", "d"]);
  });
});
