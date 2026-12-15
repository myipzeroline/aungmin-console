import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  bahtToSatang,
  bkkStamp,
  dayFigures,
  forgetKickoffTokens,
  GAME_STEP,
  gameList,
  history,
  isTakenError,
  KickoffError,
  kickoffConfig,
  kickoffHidden,
  launchUrl,
  listProviders,
  movable,
  parseFigures,
  parseHistory,
  playerInfo,
  registerPlayer,
  satangToBaht,
  setKickoffTransport,
  transfer,
  type KickoffRequest,
} from "./kickoff";

const ENV = { KICKOFF_API_PASSWORD: "pw01", KICKOFF_AGENT: "agent01" };
const GATEWAY = "https://auto.kickoffbet-wt.com/gateway/";
const LOBBY = "https://lobby.kickoffbet-wt.com/";

/** A token shaped like Kickoff's: a JWT whose payload carries iat/exp in seconds. */
const jwt = (iat: number, exp: number) => `h.${Buffer.from(JSON.stringify({ iat, exp })).toString("base64url")}.s`;
const nowSec = () => Math.floor(Date.now() / 1000);

type Reply = { status?: number; json?: unknown; text?: string; throws?: Error };
function fakeKickoff(handler: (req: KickoffRequest) => Reply) {
  const calls: KickoffRequest[] = [];
  const restore = setKickoffTransport(async (req) => {
    calls.push(req);
    const r = handler(req);
    if (r.throws) throw r.throws;
    return { status: r.status ?? 200, text: r.text ?? JSON.stringify(r.json) };
  });
  return { calls, restore, signins: () => calls.filter((c) => c.url === `${GATEWAY}auth/signin`).length };
}
const ok = (result: unknown) => ({ json: { result, status: "SUCCESS", message: "Success", timestamp: 1 } });
const err = (message: string) => ({ json: { result: null, status: "ERROR", message, timestamp: 1 } });
const agentSignin = () => ok({ accessToken: jwt(nowSec(), nowSec() + 300), tokenType: "Bearer" });
const timeout = () => Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });

let restore: (() => void) | null = null;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.UTC(2026, 11, 14, 5, 0, 0));
  for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v);
  forgetKickoffTokens();
});
afterEach(() => {
  restore?.();
  restore = null;
  vi.useRealTimers();
  vi.unstubAllEnvs();
});
function stub(handler: (req: KickoffRequest) => Reply) {
  const fake = fakeKickoff(handler);
  restore = fake.restore;
  return fake;
}

describe("configuration and money", () => {
  test("needs the API password and the agent; addresses and the API user default to Kickoff's", () => {
    expect(kickoffConfig({})).toBeNull();
    expect(kickoffConfig({ KICKOFF_AGENT: "agent01" })).toBeNull();
    expect(kickoffConfig(ENV)).toEqual({ gatewayUrl: GATEWAY, lobbyUrl: LOBBY, apiUser: "kickoffapi", apiPassword: "pw01", agent: "agent01" });
    expect(kickoffConfig({ ...ENV, KICKOFF_API_URL: "https://gw.test/gateway", KICKOFF_LOBBY_URL: "https://lobby.test", KICKOFF_API_USER: "me" })).toMatchObject({
      gatewayUrl: "https://gw.test/gateway/",
      lobbyUrl: "https://lobby.test/",
      apiUser: "me",
    });
  });

  test("the agent and the API credentials are what staff screens must never show", () => {
    expect(kickoffHidden()).toEqual(["agent01", "kickoffapi", "pw01"]);
  });

  test("one credit is one baht and only whole baht move into or out of the game", () => {
    expect(GAME_STEP).toBe(100);
    expect(movable(123_45)).toBe(123_00);
    expect(movable(99)).toBe(0);
    expect(satangToBaht(123_00)).toBe(123);
    expect(() => satangToBaht(123_45)).toThrow(RangeError);
    expect(bahtToSatang(123.45)).toBe(123_45);
    expect(bahtToSatang("1,000.5")).toBe(1000_50);
    expect(bahtToSatang(0)).toBe(0);
    expect(bahtToSatang(null)).toBeNull();
    expect(bahtToSatang("abc")).toBeNull();
  });

  test("stamps are Bangkok wall-clock time in Kickoff's format", () => {
    expect(bkkStamp(Date.UTC(2026, 11, 14, 17, 5, 9))).toBe("2026-12-15 00:05:09");
  });
});

describe("the agent's gateway token", () => {
  test("signs in with the API user, password and agent, then sends the token as a Bearer header", async () => {
    const k = stub((req) => (req.url.endsWith("auth/signin") ? agentSignin() : ok({ username: "p1", credit: 5 })));
    await playerInfo("p1");
    expect(k.calls[0]).toMatchObject({ method: "POST", url: `${GATEWAY}auth/signin`, body: { username: "kickoffapi", password: "pw01", agentName: "agent01" } });
    expect(k.calls[1]).toMatchObject({ method: "GET", url: `${GATEWAY}users/info?username=p1` });
    expect(k.calls[1].token).toMatch(/^h\./);
  });

  test("is reused for four minutes of its five, then fetched again", async () => {
    const k = stub((req) => (req.url.endsWith("auth/signin") ? agentSignin() : ok({ username: "p1", credit: 5 })));
    await playerInfo("p1");
    await playerInfo("p2");
    expect(k.signins()).toBe(1);
    vi.setSystemTime(Date.now() + 241_000);
    await playerInfo("p3");
    expect(k.signins()).toBe(2);
  });

  test("calls arriving together while the token is stale share one sign-in", async () => {
    const k = stub((req) => (req.url.endsWith("auth/signin") ? agentSignin() : ok({ username: "p1", credit: 5 })));
    await Promise.all(["p1", "p2", "p3", "p4", "p5"].map((u) => playerInfo(u)));
    expect(k.signins()).toBe(1);
    vi.setSystemTime(Date.now() + 241_000);
    await Promise.all(["p1", "p2", "p3"].map((u) => playerInfo(u)));
    expect(k.signins()).toBe(2);
  });

  test("a read may be given a shorter time limit than the 15 seconds money moves wait", async () => {
    const k = stub((req) => (req.url.endsWith("auth/signin") ? agentSignin() : ok({ username: "p1", credit: 5 })));
    await playerInfo("p1", { timeoutMs: 4_000 });
    await playerInfo("p2");
    expect(k.calls.filter((c) => c.url.includes("users/info")).map((c) => c.timeoutMs)).toEqual([4_000, 15_000]);
  });

  test("an answer that says the token is bad signs in again once and repeats the call", async () => {
    let infos = 0;
    const k = stub((req) => {
      if (req.url.endsWith("auth/signin")) return agentSignin();
      infos++;
      return infos === 1 ? err("token expired") : ok({ username: "p1", credit: 5 });
    });
    expect(await playerInfo("p1")).toEqual({ username: "p1", balance: 5_00 });
    expect(k.signins()).toBe(2);
    expect(infos).toBe(2);
  });
});

describe("players", () => {
  test("a player's credit reads as satang; an unknown player is null", async () => {
    stub((req) => (req.url.endsWith("auth/signin") ? agentSignin() : req.url.includes("ghost") ? err("this username is forbidden") : ok({ username: "p1", credit: 123.45 })));
    expect(await playerInfo("p1")).toEqual({ username: "p1", balance: 123_45 });
    expect(await playerInfo("ghost")).toBeNull();
  });

  test("registration sends every field Kickoff requires under the agent, with zero credit", async () => {
    const k = stub((req) => (req.url.endsWith("auth/signin") ? agentSignin() : ok("register user agent015000000001 success")));
    await registerPlayer({ username: "agent015000000001", password: "Pw1", firstName: "สมชาย", lastName: "ใจดี", tel: "0812345678", accNo: "1234567890", accName: "สมชาย ใจดี" });
    expect(k.calls[1]).toMatchObject({
      method: "POST",
      url: `${GATEWAY}users/register`,
      body: { upLine: "agent01", username: "agent015000000001", password: "Pw1", firstName: "สมชาย", lastName: "ใจดี", tel: "0812345678", lineId: "", bankId: 0, accNo: "1234567890", accName: "สมชาย ใจดี", credit: 0 },
    });
  });

  test("a refused registration throws, and a taken name is recognisable", async () => {
    stub((req) => (req.url.endsWith("auth/signin") ? agentSignin() : err("username already exist")));
    const failure = await registerPlayer({ username: "x", password: "y", firstName: "a", lastName: "b", tel: "", accNo: "1", accName: "c" }).catch((e) => e);
    expect(failure).toBeInstanceOf(KickoffError);
    expect(failure.kind).toBe("api");
    expect(isTakenError(failure)).toBe(true);
    expect(isTakenError(new KickoffError("api", null, "bank account required"))).toBe(false);
  });
});

describe("moving credit", () => {
  const send = (reply: () => Reply) => stub((req) => (req.url.endsWith("auth/signin") ? agentSignin() : reply()));

  test("sends whole baht and reports done when Kickoff says SUCCESS", async () => {
    const k = send(() => ok("deposit success"));
    expect(await transfer("p1", "deposit", 123_00)).toEqual({ status: "done" });
    expect(k.calls[1]).toMatchObject({ method: "POST", url: `${GATEWAY}users/finance`, body: { username: "p1", type: "deposit", amount: 123 } });
  });

  test("an ERROR answer means nothing moved: short credit is told apart from other refusals", async () => {
    send(() => err("credit not enough"));
    expect(await transfer("p1", "withdraw", 50_00)).toEqual({ status: "failed", reason: "insufficient", message: "credit not enough" });
    restore?.();
    send(() => err("user is locked"));
    expect(await transfer("p1", "withdraw", 50_00)).toEqual({ status: "failed", reason: "rejected", message: "user is locked" });
  });

  test("no clear answer (timeout, network, server error, garbage) is unknown, never failed", async () => {
    for (const reply of [() => ({ throws: timeout() }), () => ({ throws: new Error("socket hang up") }), () => ({ status: 502, text: "Bad Gateway" }), () => ({ text: "<html>" })]) {
      send(reply);
      expect((await transfer("p1", "deposit", 10_00)).status).toBe("unknown");
      restore?.();
    }
  });

  test("satang that do not make a whole baht are refused before anything is sent", async () => {
    const k = send(() => ok("x"));
    await expect(transfer("p1", "deposit", 10_50)).rejects.toThrow(RangeError);
    expect(k.calls).toHaveLength(0);
  });
});

describe("history and figures", () => {
  test("history rows read whatever names Kickoff uses for type, amount, time and id", () => {
    expect(parseHistory([{ id: 9, type: "deposit", amount: 100, createdDate: "2026-12-14 18:00:05" }])).toEqual([
      { type: "deposit", amount: 100_00, at: Date.UTC(2026, 11, 14, 11, 0, 5), ref: "9" },
    ]);
    expect(parseHistory({ content: [{ transType: "WITHDRAW", credit: "-50.5", createDate: 1797249113027 }] })).toEqual([
      { type: "withdraw", amount: 50_50, at: 1797249113027, ref: "withdraw:5050:1797249113027" },
    ]);
    expect(parseHistory([{ action: "ถอนเงิน", value: 20, time: "2026-12-14T11:00:00Z", transId: "T1" }])).toEqual([{ type: "withdraw", amount: 20_00, at: Date.UTC(2026, 11, 14, 11, 0, 0), ref: "T1" }]);
  });

  test("rows of other kinds are left out, but one row without an amount or a time makes the whole history unreadable", () => {
    // Reading such a history as "no transfer" would undo a transfer Kickoff did apply: paid twice.
    expect(parseHistory([{ type: "bonus", amount: 5, date: "2026-12-14 10:00:00" }, null])).toEqual([]);
    expect(parseHistory([{ type: "deposit", amount: 5, date: "2026-12-14 10:00:00" }, { type: "deposit" }])).toBeNull();
    expect(parseHistory([{ kind: "deposit", money: 5, when: "yesterday" }])).toBeNull();
    expect(parseHistory(null)).toBeNull();
    expect(parseHistory("nope")).toBeNull();
  });

  test("history asks for Bangkok times; 'not found' is no rows, other errors are unreadable", async () => {
    let reply: Reply = err("not found username= p1");
    const k = stub((req) => (req.url.endsWith("auth/signin") ? agentSignin() : reply));
    expect(await history("p1", Date.UTC(2026, 11, 14, 4, 0, 0), Date.UTC(2026, 11, 14, 5, 0, 0))).toEqual([]);
    expect(k.calls[1].url).toBe(`${GATEWAY}users/finance?username=p1&startDate=2026-12-14%2011%3A00%3A00&endDate=2026-12-14%2012%3A00%3A00`);
    reply = err("system busy");
    expect(await history("p1", 0, 1)).toBeNull();
    reply = { throws: timeout() };
    expect(await history("p1", 0, 1)).toBeNull();
  });

  test("daily figures read the bets of each player under whatever name Kickoff uses", async () => {
    expect(parseFigures([{ username: "p1", turnover: 150.5 }, { userName: "p2", validAmount: "20" }, { turnover: 5 }])).toEqual([
      { username: "p1", bets: 150_50 },
      { username: "p2", bets: 20_00 },
    ]);
    expect(parseFigures({ result: 1 })).toBeNull();
    const k = stub((req) => (req.url.endsWith("auth/signin") ? agentSignin() : ok([])));
    expect(await dayFigures("2026-12-14")).toEqual([]);
    expect(k.calls[1].url).toBe(`${GATEWAY}users/turn?startDate=2026-12-14&endDate=2026-12-14`);
  });
});

describe("the lobby", () => {
  const player = { username: "agent015000000001", password: "Pw1" };
  const memberSignin = (life = 604_800) => ({ json: { message: "SUCCESS", result: { bearerToken: jwt(nowSec(), nowSec() + life) } } });

  test("providers come from the public list, without the rows that have no name", async () => {
    stub(() => ({
      json: {
        message: "SUCCESS",
        result: [
          { lobbyId: 22, lobbyName: "Pragmatic Slot", maintainance: false, gameTypeCode: 0, gameType: "slot", gameList: true, prefix: "PMSL", rec: null, position: 1, endMaintenance: null },
          { lobbyId: 2112, lobbyName: null, gameTypeCode: null, gameType: "", gameList: true, prefix: null, position: null },
        ],
      },
    }));
    expect(await listProviders()).toEqual([{ lobbyId: 22, name: "Pragmatic Slot", typeCode: 0, kickoffType: "slot", prefix: "PMSL", hasGames: true, maintenance: false, position: 1 }]);
  });

  test("a provider's games come with the player's lobby token; names fall back to the code", async () => {
    const k = stub((req) =>
      req.url.endsWith("v1/auth/signin")
        ? memberSignin()
        : { json: { message: "SUCCESS", result: [{ gameCode: "vs20x", gameName: "vs20x", gameImage: "https://img/x.png", gameImage1: null, gameImage2: null, gameType: "cs" }, { gameCode: 7, gameName: "", gameImage: null, gameImage1: "https://img/7.png" }] } },
    );
    expect(await gameList(player, 22)).toEqual([
      { code: "vs20x", name: "vs20x", image: "https://img/x.png", kind: "cs" },
      { code: "7", name: "7", image: "https://img/7.png", kind: null },
    ]);
    expect(k.calls[0]).toMatchObject({ method: "POST", url: `${LOBBY}v1/auth/signin`, body: player });
    expect(k.calls[1]).toMatchObject({ method: "POST", url: `${LOBBY}v1/lobby/game-list`, body: { lobbyId: 22 } });
    expect(k.calls[1].token).toMatch(/^h\./);
  });

  test("pictures given without a scheme (Joker's //host/path) are read as https", async () => {
    stub((req) =>
      req.url.endsWith("v1/auth/signin") ? memberSignin() : { json: { message: "SUCCESS", result: [{ gameCode: "e6as", gameName: "Nezha 2", gameImage: "//img.test/nezha.png" }, { gameCode: "x", gameName: "X", gameImage: "img.test/relative.png" }] } },
    );
    expect((await gameList(player, 32)).map((g) => g.image)).toEqual(["https://img.test/nezha.png", null]);
  });

  test("a provider whose list comes back empty-handed has no games, it is not an error", async () => {
    stub((req) => (req.url.endsWith("v1/auth/signin") ? memberSignin() : { json: { message: "SUCCESS", result: null } }));
    expect(await gameList(player, 77)).toEqual([]);
  });

  test("the lobby token is kept until a day before it ends; a refused one is renewed once", async () => {
    let launches = 0;
    const k = stub((req) => {
      if (req.url.endsWith("v1/auth/signin")) return memberSignin();
      launches++;
      return launches === 3 ? { status: 401, json: { message: "permission is require" } } : { json: { message: "SUCCESS", result: "https://game.test/play?t=1" } };
    });
    const args = { lobbyId: 31, gameCode: "", mobile: true, ip: "203.0.113.9", homePage: "https://vittc.com" };
    expect(await launchUrl(player, args)).toBe("https://game.test/play?t=1");
    expect(k.calls[1]).toMatchObject({ url: `${LOBBY}v1/lobby/launch`, body: args });
    await launchUrl(player, args);
    expect(k.calls.filter((c) => c.url.endsWith("v1/auth/signin"))).toHaveLength(1);
    await launchUrl(player, args); // refused once, renewed, repeated
    expect(k.calls.filter((c) => c.url.endsWith("v1/auth/signin"))).toHaveLength(2);
    vi.setSystemTime(Date.now() + 6 * 86_400_000 + 1000);
    await launchUrl(player, args);
    expect(k.calls.filter((c) => c.url.endsWith("v1/auth/signin"))).toHaveLength(3);
  });

  test("one player's launches at the same moment share one lobby sign-in", async () => {
    const k = stub((req) => (req.url.endsWith("v1/auth/signin") ? memberSignin() : { json: { message: "SUCCESS", result: "https://game.test/play?t=1" } }));
    const args = { lobbyId: 31, gameCode: "", mobile: true, ip: "203.0.113.9", homePage: "https://vittc.com" };
    await Promise.all([launchUrl(player, args), launchUrl(player, args), launchUrl(player, args)]);
    expect(k.calls.filter((c) => c.url.endsWith("v1/auth/signin"))).toHaveLength(1);
  });

  test("a launch answer without an address is an error", async () => {
    stub((req) => (req.url.endsWith("v1/auth/signin") ? memberSignin() : { json: { message: "SUCCESS", result: "" } }));
    await expect(launchUrl(player, { lobbyId: 1, gameCode: "", mobile: false, ip: "1.1.1.1", homePage: "https://vittc.com" })).rejects.toBeInstanceOf(KickoffError);
  });
});
