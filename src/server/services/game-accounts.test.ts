import { describe, expect, test } from "vitest";
import { newGamePassword } from "@/server/game-secret";
import { newPlayerName, registrationOf } from "./game-accounts";

describe("a member's Kickoff player", () => {
  test("is named after the agent with ten digits starting with 5, never like a Thai phone number", () => {
    const names = Array.from({ length: 50 }, () => newPlayerName("kobjx"));
    for (const n of names) expect(n).toMatch(/^kobjx5\d{9}$/);
    expect(new Set(names).size).toBeGreaterThan(45);
  });

  test("gets a 13-character password Kickoff accepts: upper, lower, letters or digits, ending in a digit", () => {
    for (let i = 0; i < 50; i++) expect(newGamePassword()).toMatch(/^[A-HJ-NP-Z][a-km-np-z][A-HJ-NP-Za-km-np-z2-9]{10}[2-9]$/);
  });

  test("registers with the member's name, phone and bank, split for Kickoff", () => {
    expect(registrationOf({ id: 7, phone: "0812345678", name: "สมชาย  ใจดี", bank_account: "123-4-56789-0", bank_name: "นาย สมชาย ใจดี" })).toEqual({
      firstName: "สมชาย",
      lastName: "ใจดี",
      tel: "0812345678",
      accNo: "1234567890",
      accName: "นาย สมชาย ใจดี",
    });
  });

  test("never sends an empty required field: Kickoff refuses them", () => {
    expect(registrationOf({ id: 7, phone: null, name: "", bank_account: null, bank_name: null })).toEqual({
      firstName: "Member",
      lastName: "7",
      tel: "",
      accNo: "0000000000",
      accName: "Member 7",
    });
    expect(registrationOf({ id: 8, phone: "+66 81", name: "Somchai", bank_account: "", bank_name: " " })).toEqual({
      firstName: "Somchai",
      lastName: "8",
      tel: "",
      accNo: "0000000000",
      accName: "Somchai",
    });
  });
});
