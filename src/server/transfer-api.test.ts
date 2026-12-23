import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  creditsToSatang,
  gameLog,
  getOrder,
  getUser,
  hundredths,
  movable,
  newOrderId,
  playerDays,
  reportsReady,
  satangToCredits,
  scoreLog,
  setScore,
  setTransferTransport,
  signOf,
  transferConfig,
  transferHidden,
} from "./transfer-api";

const PUSSY = { PUSSY888_AGENT: "agent01", PUSSY888_AUTHCODE: "AUTHCODE01", PUSSY888_SECRET_KEY: "SECRETKEY01" };
const KISS = {
  "918_API_URL": "http://api.918kiss.com:9991/",
  "918_API2_URL": "http://reports.918kiss.test/",
  "918KISS_AGENT": "kissagent",
  "918KISS_ACTION_USER": "kissaction",
  "918KISS_AUTHCODE": "KISSAUTH01",
  "918KISS_SECRET_KEY": "KISSSECRET01",
};

describe("the transfer games' API basics", () => {
  test("the signature is md5 of authcode + key + time + secret, lower-cased in, upper-cased out", () => {
    // Worked out independently with Python's hashlib for the same inputs (pussymobi's test).
    expect(signOf("AUTHCODE01", "th123", 1_700_000_000_000, "SECRETKEY01")).toBe("9582C48BDC5382420F3CA45226B65C21");
  });

  test("amounts with two decimals read as whole hundredths", () => {
    expect(hundredths("4930.12")).toBe(493012);
    expect(hundredths("1,000.5")).toBe(100050);
    expect(hundredths(" ")).toBe(0);
    expect(hundredths("abc")).toBeNull();
  });

  test("at 10 baht a credit, ฿100 of website money is 10 credits in the game, and back", () => {
    expect(satangToCredits(100_00, 10)).toBe("10.00");
    expect(satangToCredits(-100_00, 10)).toBe("-10.00");
    expect(satangToCredits(1_50, 10)).toBe("0.15");
    expect(creditsToSatang("10.00", 10)).toBe(100_00);
    expect(creditsToSatang("12.34", 10)).toBe(123_40);
    expect(creditsToSatang("-0.01", 10)).toBe(-10);
    // A single satang cannot be sent: the smallest step is a hundredth of a credit, 10 satang.
    expect(() => satangToCredits(1_05, 10)).toThrow(RangeError);
  });

  test("only whole hundredths of a credit move: the rest stays behind", () => {
    expect(movable("pussy888", 100_00)).toBe(100_00);
    expect(movable("pussy888", 5_25)).toBe(5_20);
    expect(movable("kiss918", 9)).toBe(0);
  });

  test("order ids are UUID version 7 in 32 letters and digits: unique, in time order, within the game's 50 characters", () => {
    const ids = Array.from({ length: 200 }, () => newOrderId());
    expect(new Set(ids).size).toBe(200);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{12}7[0-9a-f]{3}[89ab][0-9a-f]{15}$/);
    expect(Math.abs(parseInt(ids[0].slice(0, 12), 16) - Date.now())).toBeLessThan(60_000);
  });

  test("Pussy888 reads PUSSY888_*; its API address defaults to the documented host, its report address is the environment's alone", () => {
    expect(transferConfig("pussy888", {})).toBeNull();
    expect(transferConfig("pussy888", PUSSY)).toMatchObject({
      agent: "agent01",
      actionUser: "agent01",
      apiUrl: "http://api.pussy888.com/",
      api2Url: null,
      bahtPerCredit: 10,
    });
    expect(transferConfig("pussy888", { ...PUSSY, PUSSY888_API_URL: "https://x.test" })?.apiUrl).toBe("https://x.test/");
    expect(transferConfig("pussy888", { ...PUSSY, PUSSY888_API2_URL: "http://api2.pussy888.com" })?.api2Url).toBe("http://api2.pussy888.com/");
  });

  test("918Kiss reads the names its agent's papers use; its report address is the environment's alone", () => {
    expect(transferConfig("kiss918", {})).toBeNull();
    expect(transferConfig("kiss918", KISS)).toEqual({
      apiUrl: "http://api.918kiss.com:9991/",
      api2Url: "http://reports.918kiss.test/",
      agent: "kissagent",
      actionUser: "kissaction",
      authcode: "KISSAUTH01",
      secretKey: "KISSSECRET01",
      bahtPerCredit: 10,
    });
    // KISS918_* for tools that refuse a name starting with a digit.
    expect(transferConfig("kiss918", { KISS918_AGENT: "a", KISS918_AUTHCODE: "b", KISS918_SECRET_KEY: "c" })).toMatchObject({
      agent: "a",
      apiUrl: "http://api.918kiss.com:9991/",
      api2Url: null,
    });
    expect(transferConfig("kiss918", { ...KISS, "918_API2_URL": "", KISS918_API2_URL: "http://api.918kiss.com:9919" })?.api2Url).toBe(
      "http://api.918kiss.com:9919/",
    );
    // The products never read each other's keys.
    expect(transferConfig("kiss918", PUSSY)).toBeNull();
    expect(transferConfig("pussy888", KISS)).toBeNull();
  });

  test("the credit rate must be a whole number of baht, or the product stays off", () => {
    expect(transferConfig("pussy888", { ...PUSSY, PUSSY888_BAHT_PER_CREDIT: "1" })?.bahtPerCredit).toBe(1);
    expect(transferConfig("pussy888", { ...PUSSY, PUSSY888_BAHT_PER_CREDIT: "2.5" })).toBeNull();
    expect(transferConfig("kiss918", { ...KISS, "918KISS_BAHT_PER_CREDIT": "0" })).toBeNull();
    expect(transferConfig("kiss918", { ...KISS, "918KISS_BAHT_PER_CREDIT": "ten" })).toBeNull();
  });
});

describe("the transfer games' API calls", () => {
  let calls: { url: string; body: URLSearchParams }[];
  let answer: (url: string) => { status: number; text: string } | Error;
  let restore: () => void;

  beforeEach(() => {
    // A server with both products set up, each with its report address.
    for (const [k, v] of Object.entries({ ...PUSSY, PUSSY888_API2_URL: "http://api2.pussy888.com/", ...KISS })) vi.stubEnv(k, v);
    calls = [];
    restore = setTransferTransport(async (url, body) => {
      calls.push({ url, body });
      const a = answer(url);
      if (a instanceof Error) throw a;
      return a;
    });
  });
  afterEach(() => {
    restore();
    vi.unstubAllEnvs();
  });

  const json = (v: unknown) => ({ status: 200, text: JSON.stringify(v) });

  test("setScore signs with the player's name and sends credits (฿100 = 10.00), on each product's own host", async () => {
    answer = () => json({ acc: "th123", code: 1, money: "15.00", msg: "success ", success: true });
    const r = await setScore("pussy888", "th123", 100_00, "ORDER1", "10.0.0.1");
    expect(r).toEqual({ status: "done", balance: 150_00, code: 1, message: "success" });
    const { url, body } = calls[0];
    expect(url).toBe("http://api.pussy888.com/ashx/account/setScore.ashx");
    expect(body.get("scoreNum")).toBe("10.00");
    expect(body.get("ActionUser")).toBe("agent01");
    expect(body.get("sign")).toBe(signOf("AUTHCODE01", "th123", Number(body.get("time")), "SECRETKEY01"));

    await setScore("kiss918", "k123", -50_00, "ORDER2");
    expect(calls[1].url).toBe("http://api.918kiss.com:9991/ashx/account/setScore.ashx");
    expect(calls[1].body.get("scoreNum")).toBe("-5.00");
    expect(calls[1].body.get("ActionUser")).toBe("kissaction");
    expect(calls[1].body.get("sign")).toBe(signOf("KISSAUTH01", "k123", Number(calls[1].body.get("time")), "KISSSECRET01"));
  });

  test("a refusal the game names is a failure; anything unclear is unknown and must be looked up", async () => {
    answer = () => json({ code: -7, msg: "in game", success: false });
    expect(await setScore("pussy888", "th123", -10_00, "o1")).toMatchObject({ status: "failed", reason: "inGame" });
    answer = () => json({ code: -8, msg: "no money", success: false });
    expect(await setScore("pussy888", "th123", -10_00, "o2")).toMatchObject({ status: "failed", reason: "insufficient" });
    answer = () => json({ code: -3, msg: "busy", success: false });
    expect(await setScore("pussy888", "th123", 10_00, "o3")).toMatchObject({ status: "unknown", code: -3 });
    answer = () => json({ code: -1, msg: "order exists", success: false });
    expect(await setScore("pussy888", "th123", 10_00, "o4")).toMatchObject({ status: "unknown", code: -1 });
    answer = () => Object.assign(new Error("timed out"), { name: "TimeoutError" });
    expect(await setScore("pussy888", "th123", 10_00, "o5")).toMatchObject({ status: "unknown" });
    answer = () => ({ status: 502, text: "bad gateway" });
    expect(await setScore("pussy888", "th123", 10_00, "o6")).toMatchObject({ status: "unknown" });
    answer = () => ({ status: 200, text: "<html>" });
    expect(await setScore("pussy888", "th123", 10_00, "o7")).toMatchObject({ status: "unknown" });
  });

  test("getUser reads the balance and tells a missing account from an error", async () => {
    answer = () => json({ Account: "th123", Agent: "agent01", MoneyNum: "12.50", Status: 1, GameID: -1, TableID: -1, success: true });
    expect(await getUser("pussy888", "th123")).toMatchObject({ username: "th123", balance: 125_00, credits: 12_50, active: true, inGame: false });
    answer = () => json({ code: -1, msg: "no this account ..", success: false, type: 2 });
    expect(await getUser("pussy888", "th404")).toBeNull();
    answer = () => json({ code: -2, msg: "sign error", success: false });
    await expect(getUser("pussy888", "th123")).rejects.toThrow("sign error");
  });

  test("getOrder signs with the order id and asks api2", async () => {
    answer = () =>
      json({
        Account: "kissagent",
        AfterNum: "9",
        C_DateTime: "2018-06-20 10:29:22.777",
        OrderId: "o1",
        ScoreNum: "-1",
        UserName: "k123",
        code: 1,
        success: true,
      });
    expect(await getOrder("kiss918", "o1")).toEqual({ exists: true, username: "k123", amount: -10_00, after: 90_00, at: "2018-06-20 10:29:22.777" });
    expect(calls[0].url).toBe("http://reports.918kiss.test/ashx/getOrder.ashx");
    expect(calls[0].body.get("sign")).toBe(signOf("KISSAUTH01", "o1", Number(calls[0].body.get("time")), "KISSSECRET01"));
    answer = () => json({ Account: "", AfterNum: "0", C_DateTime: "", OrderId: "o2", ScoreNum: "0", UserName: "", code: 0, success: false });
    expect((await getOrder("kiss918", "o2")).exists).toBe(false);
  });

  test("the daily report turns press and win (credits) into bets and the house result in baht", async () => {
    answer = () => json({ msg: "ok", results: [{ mydate: "2026-12-10 ", press: "150", win: "-20.05", username: "th123" }], success: true });
    expect(await playerDays("pussy888", "th123", "2026-12-10", "2026-12-11")).toEqual([{ day: "2026-12-10", bets: 1500_00, houseWin: -200_50 }]);
    expect(calls[0].body.get("sDate")).toBe("2026-12-10 00:00:00");
    expect(calls[0].body.get("eDate")).toBe("2026-12-11 23:59:59");
  });

  // 2026-12-22 00:00 and 2026-12-23 00:00 in Bangkok (UTC+7): on the games' clock (UTC+8) an hour later.
  const DAY_START = Date.UTC(2026, 11, 21, 17, 0, 0);
  const DAY_END = Date.UTC(2026, 11, 22, 17, 0, 0);

  test("the credit log is asked on the games' clock and read in website money, before worked out from after", async () => {
    // Pussy888's real answer for a test member (2026-12-23), the agent's name swapped for the test's.
    answer = () =>
      json({
        dbScoreNum: "0",
        dbcount: 0,
        msg: "ns2023.1",
        results: [
          {
            Account: "agent01",
            ActionIP: "172.33.13.147",
            Action_Type: 0,
            AfterNum: "0",
            C_DateTime: "2026-12-21 15:53:01.077",
            Index_NO: 2857807,
            OrderId: "01a29796ee5b7a65bef86041ce4d22f5",
            Rownum: 1,
            ScoreNum: "-1",
            UserName: "th299424477",
          },
          {
            Account: "agent01",
            ActionIP: "172.33.13.147",
            Action_Type: 0,
            AfterNum: "1",
            C_DateTime: "2026-12-21 15:51:50.823",
            Index_NO: 2857805,
            OrderId: "01a29795da4d73f0b4ed03d8866d5955",
            Rownum: 2,
            ScoreNum: "1",
            UserName: "th299424477",
          },
        ],
        success: true,
        total: 2,
        totalScore: "0",
      });
    const r = await scoreLog("pussy888", "th299424477", DAY_START, DAY_END, 2);
    expect(r).toEqual({
      total: 2,
      rows: [
        // Logged 15:53:01.077 on the games' clock: 14:53:01.077 in Bangkok, when the website took 1 credit (฿10) out.
        {
          id: "2857807",
          at: Date.UTC(2026, 11, 21, 7, 53, 1, 77),
          amount: -10_00,
          before: 10_00,
          after: 0,
          orderId: "01a29796ee5b7a65bef86041ce4d22f5",
          by: "agent01",
          ip: "172.33.13.147",
        },
        {
          id: "2857805",
          at: Date.UTC(2026, 11, 21, 7, 51, 50, 823),
          amount: 10_00,
          before: 0,
          after: 10_00,
          orderId: "01a29795da4d73f0b4ed03d8866d5955",
          by: "agent01",
          ip: "172.33.13.147",
        },
      ],
    });
    const { url, body } = calls[0];
    expect(url).toBe("http://api2.pussy888.com/ashx/UserscoreLog.ashx");
    expect(body.get("userName")).toBe("th299424477");
    expect(body.get("sDate")).toBe("2026-12-22 01:00:00");
    expect(body.get("eDate")).toBe("2026-12-23 01:00:00");
    expect(body.get("pageIndex")).toBe("2");
    expect(body.get("sign")).toBe(signOf("AUTHCODE01", "th299424477", Number(body.get("time")), "SECRETKEY01"));
  });

  test("a credit log line without a time or an after reads as unknown, not as zero", async () => {
    answer = () => json({ results: [{ Account: "x", C_DateTime: "", Index_NO: 1, OrderId: "o", ScoreNum: "2.5" }], success: true, total: 1 });
    expect((await scoreLog("pussy888", "th1", DAY_START, DAY_END)).rows[0]).toMatchObject({ at: null, amount: 25_00, before: null, after: null });
  });

  test("the game log is asked a page at a time on the games' clock, with the period's bets and wins", async () => {
    answer = () =>
      json({
        bet: "12.00",
        win: "30.50",
        currMoney: "118.50",
        msg: "ok",
        results: [{ BeginBlance: "100.00", EndBlance: "128.50", bet: "2.00", Win: "30.50", CreateTime: "2026-12-22 10:15:30", GameName: "Great Blue" }],
        success: true,
        total: 101,
      });
    const r = await gameLog("pussy888", "th299424477", DAY_START, DAY_END, 2, 100);
    expect(r).toEqual({
      busy: false,
      total: 101,
      bet: 120_00,
      win: 305_00,
      rows: [
        {
          at: Date.UTC(2026, 11, 22, 2, 15, 30),
          kind: "round",
          game: "Great Blue",
          bet: 20_00,
          win: 305_00,
          before: 1000_00,
          after: 1285_00,
          amount: 0,
          orderId: "",
        },
      ],
    });
    const { url, body } = calls[0];
    expect(url).toBe("http://api2.pussy888.com/ashx/GameLog.ashx");
    expect(body.get("sDate")).toBe("2026-12-22 01:00:00");
    expect(body.get("eDate")).toBe("2026-12-23 01:00:00");
    expect(body.get("pageIndex")).toBe("2");
    expect(body.get("pageSize")).toBe("100");
  });

  test("the game log: nothing played is an empty page, and 'try later' is busy rather than an error", async () => {
    // Pussy888's real answer for a member who has not played (2026-12-23).
    answer = () =>
      json({
        ViewTYPE: 0,
        bet: "0",
        code: 3,
        currMoney: "0",
        fg: "20241107",
        getcount: 0,
        msg: "no log",
        pageindex: 0,
        pagesize: 0,
        results: [],
        success: true,
        total: 0,
        win: "0",
      });
    expect(await gameLog("pussy888", "th1", DAY_START, DAY_END)).toEqual({ busy: false, total: 0, bet: 0, win: 0, rows: [] });
    answer = () => json({ code: -3, msg: "please try later", success: false });
    expect(await gameLog("pussy888", "th1", DAY_START, DAY_END)).toMatchObject({ busy: true, rows: [] });
    answer = () => json({ code: -2, msg: "sign error", success: false });
    await expect(gameLog("pussy888", "th1", DAY_START, DAY_END)).rejects.toThrow("sign error");
  });

  test("918Kiss lists moves of credit among the rounds: amount and order id from LogDataStr, before worked out from after", async () => {
    // 918Kiss's real answer for a test member (2026-12-23): a move out and a move in, then a round named only by its GameID.
    const move = { ClassID: 0, GameID: -1, GameName: "", LineNum: 0, LogDataType: 1, RoundNO: 0, TableID: 0, Win: "0", bet: "0", cday: 0, cno: 0 };
    answer = () =>
      json({
        ViewTYPE: 0,
        bet: "5",
        code: 0,
        currMoney: "0",
        fg: "",
        getcount: 0,
        msg: "linux.ok,get=33831723",
        pageindex: 1,
        pagesize: 5,
        results: [
          { ...move, BeginBlance: "0", EndBlance: "0", CreateTime: "2026-12-21 15:53:58", LogDataStr: "-1.0@01a29797cf4a79a8887300dcc6688771", Rownum: 1 },
          { ...move, BeginBlance: "1", EndBlance: "1", CreateTime: "2026-12-21 15:53:53", LogDataStr: "1.0@01a29797b9fe71dcb60c31ef0cb6b3ce", Rownum: 2 },
          {
            ...move,
            GameID: 21,
            LogDataType: 0,
            LogDataStr: "",
            BeginBlance: "6",
            EndBlance: "1",
            bet: "5",
            Win: "0",
            CreateTime: "2026-12-21 15:52:40",
            Rownum: 3,
          },
        ],
        success: true,
        total: 3,
        win: "0",
      });
    const r = await gameLog("kiss918", "02795444305", DAY_START, DAY_END);
    expect(r.rows).toEqual([
      {
        at: Date.UTC(2026, 11, 21, 7, 53, 58),
        kind: "credit",
        game: "",
        bet: 0,
        win: 0,
        before: 10_00,
        after: 0,
        amount: -10_00,
        orderId: "01a29797cf4a79a8887300dcc6688771",
      },
      {
        at: Date.UTC(2026, 11, 21, 7, 53, 53),
        kind: "credit",
        game: "",
        bet: 0,
        win: 0,
        before: 0,
        after: 10_00,
        amount: 10_00,
        orderId: "01a29797b9fe71dcb60c31ef0cb6b3ce",
      },
      { at: Date.UTC(2026, 11, 21, 7, 52, 40), kind: "round", game: "#21", bet: 50_00, win: 0, before: 60_00, after: 10_00, amount: 0, orderId: "" },
    ]);
    expect(r).toMatchObject({ total: 3, bet: 50_00, win: 0 });
    expect(calls[0].url).toBe("http://reports.918kiss.test/ashx/GameLog.ashx");
  });

  test("the agents' names and keys are what staff screens must never show", () => {
    expect(transferHidden().sort()).toEqual(
      ["AUTHCODE01", "KISSAUTH01", "KISSSECRET01", "SECRETKEY01", "agent01", "agent01", "kissaction", "kissagent"].sort(),
    );
  });
});

test("918Kiss's order lookups and reports go to its second address (918_API2_URL, port 9919), its accounts and credit to the first", async () => {
  vi.stubEnv("918KISS_AGENT", "kissagent");
  vi.stubEnv("918KISS_AUTHCODE", "KISSAUTH01");
  vi.stubEnv("918KISS_SECRET_KEY", "KISSSECRET01");
  vi.stubEnv("918_API2_URL", "http://api.918kiss.com:9919");
  const calls: string[] = [];
  const restore = setTransferTransport(async (url) => {
    calls.push(url);
    return { status: 200, text: JSON.stringify({ code: 1, OrderId: "o1", ScoreNum: "1", AfterNum: "1", success: true, results: [] }) };
  });
  try {
    await getOrder("kiss918", "o1");
    await playerDays("kiss918", "k1", "2026-12-10", "2026-12-11");
    await setScore("kiss918", "k1", 10_00, "o2");
    expect(calls).toEqual([
      "http://api.918kiss.com:9919/ashx/getOrder.ashx",
      "http://api.918kiss.com:9919/ashx/AccountReport.ashx",
      "http://api.918kiss.com:9991/ashx/account/setScore.ashx",
    ]);
  } finally {
    restore();
    vi.unstubAllEnvs();
  }
});

test("without its report address a game has no reports: an order lookup is refused without asking the game", async () => {
  vi.stubEnv("918KISS_AGENT", "kissagent");
  vi.stubEnv("918KISS_AUTHCODE", "KISSAUTH01");
  vi.stubEnv("918KISS_SECRET_KEY", "KISSSECRET01");
  vi.stubEnv("918_API2_URL", "");
  const calls: string[] = [];
  const restore = setTransferTransport(async (url) => {
    calls.push(url);
    return { status: 200, text: "{}" };
  });
  try {
    expect(reportsReady("kiss918")).toBe(false);
    await expect(getOrder("kiss918", "o1")).rejects.toMatchObject({ kind: "config" });
    expect(calls).toEqual([]);
  } finally {
    restore();
    vi.unstubAllEnvs();
  }
});
