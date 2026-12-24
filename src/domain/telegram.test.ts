import { describe, expect, test } from "vitest";
import { GIVE_UP_AFTER, agentLowText, ambLowText, creditedText, escapeHtml, isBotToken, isChatId, retryDelay, reviewText, staffText, transferStuckText } from "./telegram";

const at = Date.UTC(2026, 11, 1, 6, 42, 31); // 13:42:31 in Bangkok

describe("Telegram settings", () => {
  test("knows a bot token and a chat id when it sees one", () => {
    expect(isBotToken("123456789:TEST_token_not_real_0000000000000000")).toBe(true);
    expect(isBotToken("123456789:short")).toBe(false);
    expect(isBotToken("bot123:TEST_token_not_real_0000000000000000")).toBe(false);
    expect(isChatId("-1001234567890")).toBe(true);
    expect(isChatId("123456789")).toBe(true);
    expect(isChatId("@pussymobi_deposits")).toBe(true);
    expect(isChatId("12")).toBe(false);
    expect(isChatId("https://t.me/x")).toBe(false);
  });
});

describe("messages", () => {
  test("text is escaped for Telegram's HTML", () => {
    expect(escapeHtml(`<b>"A&B"</b>`)).toBe("&lt;b&gt;&quot;A&amp;B&quot;&lt;/b&gt;");
  });

  test("a credited deposit: who, how much, which account, when", () => {
    const text = creditedText({
      ref: "01a2797b-47f7-7638-81ac-1095a01a6d6e",
      amount: 500_30,
      bonus: 50_00,
      phone: "0812344521",
      member: "สมชาย <ใจดี>",
      account: { bank: "scb", hint: "X-9909", name: "บจก. พุซซี่" },
      bankAt: Date.UTC(2026, 11, 1, 6, 42),
      creditedAt: at,
      late: false,
    });
    expect(text).toContain("✅");
    // the deposit's number, tap to copy
    expect(text).toContain("<code>01a2797b-47f7-7638-81ac-1095a01a6d6e</code>");
    expect(text).toContain("฿500.30");
    expect(text).toContain("081-xxx-4521");
    expect(text).toContain("สมชาย &lt;ใจดี&gt;");
    expect(text).toContain("SCB X-9909");
    expect(text).toContain("13:42");
    expect(text).toContain("฿50.00");
    expect(text).not.toContain("0812344521");
  });

  test("a late one says so", () => {
    const text = creditedText({
      ref: "DP000001",
      amount: 100_10,
      bonus: 0,
      phone: null,
      member: "",
      account: { bank: "kbank", hint: "xxx-x-x4587-x", name: "" },
      bankAt: null,
      creditedAt: at,
      late: true,
    });
    expect(text).toContain("หมดเวลา");
    expect(text).not.toContain("โบนัส");
  });

  test("money for staff to check: the reason, the money, the sender and the likely deposit", () => {
    const text = reviewText({
      reason: "round_amount",
      amount: 500_00,
      account: { bank: "scb", hint: "X-9909", name: "" },
      bankAt: Date.UTC(2026, 11, 1, 6, 42),
      from: { name: "นาย เสกสรร ให", account: "X-5876", bank: "กสิกรไทย" },
      suggested: { ref: "01a2797b-47f7-7638-81ac-1095a01a6d6e", amount: 500_30, phone: "0812344521" },
    });
    expect(text).toContain("⚠️");
    expect(text).toContain("ทศนิยม");
    expect(text).toContain("฿500.00");
    expect(text).toContain("นาย เสกสรร ให X-5876 กสิกรไทย");
    expect(text).toContain("<code>01a2797b-47f7-7638-81ac-1095a01a6d6e</code>");
  });

  test("what staff did, with their reason", () => {
    const text = staffText({ action: "link", staff: "แอดมิน A", amount: 500_00, deposit: "01a2797b-47f7-7638-81ac-1095a01a6d6e", reason: "ลูกค้าโอนยอดเต็ม" });
    expect(text).toContain("แอดมิน A");
    expect(text).toContain("<code>01a2797b-47f7-7638-81ac-1095a01a6d6e</code>");
    expect(text).toContain("ลูกค้าโอนยอดเต็ม");
    expect(staffText({ action: "dismiss", staff: "B", amount: 10_00, deposit: null, reason: "คืนเงินแล้ว" })).toContain("คืนเงินแล้ว");
  });
});

describe("the AMB agent's credit", () => {
  test("running low says how much is left against the line staff set, in baht", () => {
    const text = ambLowText({ balance: 4_500_00, line: 10_000_00 });
    expect(text).toContain("<b>เครดิต AMB เหลือน้อย</b>");
    expect(text).toContain("เหลือ <b>฿4,500.00</b> ต่ำกว่าที่ตั้งไว้ ฿10,000.00");
  });
});

describe("Pussy888 and 918Kiss alerts", () => {
  test("an agent running low says how much is left against the line staff set", () => {
    const text = agentLowText({ game: "918Kiss", balance: 1_000_00, credits: "100.00", line: 10_000_00 });
    expect(text).toContain("<b>เครดิตเอเย่นต์ 918Kiss เหลือน้อย</b>");
    expect(text).toContain("เหลือ <b>฿1,000.00</b> (100.00 เครดิต) ต่ำกว่าที่ตั้งไว้ ฿10,000.00");
  });

  test("a move the game has not confirmed: which way, how much, whose (masked), and its order number to copy", () => {
    const text = transferStuckText({ game: "Pussy888", orderId: "01a2<b>", amount: -500_00, phone: "0812345678", at: Date.UTC(2026, 11, 21, 7, 51) });
    expect(text).toContain("โยกเงิน Pussy888 รอผลจากเกมส์</b> <code>01a2&lt;b&gt;</code>");
    expect(text).toContain("ออกจากเกมส์ <b>฿500.00</b>");
    expect(text).not.toContain("0812345678");
  });
});

describe("sending again after a failure", () => {
  test("waits longer each time, at most ten minutes, then gives up", () => {
    expect(retryDelay(1)).toBe(5_000);
    expect(retryDelay(2)).toBeGreaterThan(retryDelay(1));
    expect(retryDelay(50)).toBe(10 * 60_000);
    expect(GIVE_UP_AFTER).toBeGreaterThan(5);
  });
});
