import { describe, expect, test } from "vitest";
import { CATEGORIES, categoryOf, defaultCategory, isCategory, searchKey } from "./kickoff-lobby";

describe("the lobby's categories", () => {
  test("are the seven tabs members see, in their order", () => {
    expect(CATEGORIES).toEqual(["slot", "casino", "sport", "lotto", "card", "poker", "fishing"]);
    expect(isCategory("poker")).toBe(true);
    expect(isCategory("bingo")).toBe(false);
  });

  test("follow Kickoff's type codes, with the card and poker providers placed by hand", () => {
    expect(defaultCategory({ lobbyId: 22, typeCode: 0 })).toBe("slot");
    expect(defaultCategory({ lobbyId: 1, typeCode: 1 })).toBe("casino");
    expect(defaultCategory({ lobbyId: 13, typeCode: 3 })).toBe("fishing");
    expect(defaultCategory({ lobbyId: 34, typeCode: 4 })).toBe("sport");
    expect(defaultCategory({ lobbyId: 201, typeCode: 5 })).toBe("lotto");
    expect(defaultCategory({ lobbyId: 25, typeCode: 3 })).toBe("card"); // KingMaker
    expect(defaultCategory({ lobbyId: 52, typeCode: 1 })).toBe("card"); // POKDENG-KM
    expect(defaultCategory({ lobbyId: 53, typeCode: 1 })).toBe("poker"); // King Poker
    expect(defaultCategory({ lobbyId: 107, typeCode: 1 })).toBe("poker"); // MPoker
    expect(defaultCategory({ lobbyId: 999, typeCode: null })).toBeNull();
    expect(defaultCategory({ lobbyId: 999, typeCode: 9 })).toBeNull();
  });

  test("staff's choice wins, unless it is not a category", () => {
    expect(categoryOf({ lobbyId: 22, typeCode: 0, category: "poker" })).toBe("poker");
    expect(categoryOf({ lobbyId: 22, typeCode: 0, category: "bogus" })).toBe("slot");
    expect(categoryOf({ lobbyId: 22, typeCode: 0, category: null })).toBe("slot");
  });
});

describe("search keys", () => {
  test("keep only lower-case letters (Thai with its marks) and digits", () => {
    expect(searchKey("Sugar Rush X™")).toBe("sugarrushx");
    expect(searchKey("vs20sugarrushx")).toBe("vs20sugarrushx");
    expect(searchKey("  มหาจง เวย์ 2 ")).toBe("มหาจงเวย์2");
    expect(searchKey("!!!")).toBe("");
  });
});
