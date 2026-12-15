import "server-only";

/**
 * Kickoff, the game aggregator (document "kickoff-user-api-document" and its Postman collection).
 * Two hosts:
 *  - the gateway (KICKOFF_API_URL): the agent signs in (KICKOFF_API_USER / KICKOFF_API_PASSWORD /
 *    KICKOFF_AGENT, a token good for 300 s) to register players, read their credit and move credit.
 *    Every answer is HTTP 200 with `status` SUCCESS or ERROR and a `message`.
 *  - the lobby (KICKOFF_LOBBY_URL): the provider list is public; a player signs in with their own
 *    username and password (a token good for 7 days) to list a provider's games and to launch one.
 *
 * Money: Kickoff counts credit in baht, one credit = ฿1. Everything here takes and returns website money
 * in satang. Only whole baht move (GAME_STEP): whether Kickoff's transfer accepts satang is unverified.
 * Kickoff's transfer has no order id, so a transfer whose answer is lost can only be settled from the
 * player's history (see `history`).
 *
 * Self-contained (no app imports) so the member site and the back office share it verbatim:
 * a copy of the member site's src/server/kickoff.ts (../vittc-app). Change both together.
 */

export interface KickoffConfig {
  gatewayUrl: string;
  lobbyUrl: string;
  apiUser: string;
  apiPassword: string;
  /** the agent players are registered under (upLine) */
  agent: string;
}

const withSlash = (url: string) => (url.endsWith("/") ? url : `${url}/`);

/** The connection from the environment, or null while it is not configured. */
export function kickoffConfig(env: Record<string, string | undefined> = process.env): KickoffConfig | null {
  const apiPassword = env.KICKOFF_API_PASSWORD?.trim();
  const agent = env.KICKOFF_AGENT?.trim();
  if (!apiPassword || !agent) return null;
  return {
    gatewayUrl: withSlash(env.KICKOFF_API_URL?.trim() || "https://auto.kickoffbet-wt.com/gateway/"),
    lobbyUrl: withSlash(env.KICKOFF_LOBBY_URL?.trim() || "https://lobby.kickoffbet-wt.com/"),
    apiUser: env.KICKOFF_API_USER?.trim() || "kickoffapi",
    apiPassword,
    agent,
  };
}

export const kickoffReady = () => kickoffConfig() !== null;

/** What must never show on a staff screen: the agent's name and the API credentials. */
export function kickoffHidden(): string[] {
  const cfg = kickoffConfig();
  return cfg ? [cfg.agent, cfg.apiUser, cfg.apiPassword] : [];
}

/* ---------- money ---------- */

/** Satang in the smallest amount that moves into or out of the game: one whole baht. */
export const GAME_STEP = 100;
export const gameStep = () => GAME_STEP;

/** The largest part of `satang` that can move into the game (whole baht). */
export const movable = (satang: number) => satang - (satang % GAME_STEP);

/** Satang of website money as the baht Kickoff expects. Only whole baht can be sent. */
export function satangToBaht(satang: number): number {
  if (!Number.isInteger(satang) || satang % GAME_STEP !== 0) throw new RangeError(`amount must be whole baht (a multiple of ${GAME_STEP} satang)`);
  return satang / 100;
}

/** A baht amount as Kickoff sends it (123.45, "1,000.5") in satang; null when it is not a number. */
export function bahtToSatang(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v * 100) : null;
  if (typeof v !== "string") return null;
  const s = v.replace(/,/g, "").trim();
  return /^-?\d+(\.\d+)?$/.test(s) ? Math.round(Number(s) * 100) : null;
}

const BKK = 7 * 3_600_000;

/** Bangkok wall-clock "YYYY-MM-DD HH:mm:ss" of an epoch ms (Kickoff's date format). */
export const bkkStamp = (ms: number) => new Date(ms + BKK).toISOString().slice(0, 19).replace("T", " ");

/** A time as Kickoff may send it: epoch ms or seconds, Bangkok "YYYY-MM-DD HH:mm:ss", or ISO with a zone. */
export function parseTime(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v > 0 ? (v > 1e11 ? v : v * 1000) : null;
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (/^\d+$/.test(s)) return parseTime(Number(s));
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?$/.exec(s);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - BKK;
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

/* ---------- transport and errors ---------- */

export type FailureKind = "config" | "auth" | "timeout" | "network" | "http" | "parse" | "api";

/**
 * A call that did not succeed. "timeout", "network", "http" and "parse" may have reached Kickoff, so
 * anything that moves credit must be checked in the history before it is called failed; "config" and
 * "auth" never sent the call; "api" is Kickoff answering with an error.
 */
export class KickoffError extends Error {
  constructor(
    readonly kind: FailureKind,
    readonly status: number | null,
    message: string,
  ) {
    super(message);
    this.name = "KickoffError";
  }
}

export const isKickoffError = (e: unknown): e is KickoffError => e instanceof KickoffError;

/** Registration refused because the username exists already. */
export const isTakenError = (e: unknown) => e instanceof KickoffError && e.kind === "api" && /already|duplicate|taken|ซ้ำ/i.test(e.message);

export interface KickoffRequest {
  method: "GET" | "POST";
  url: string;
  body?: unknown;
  token?: string;
  timeoutMs: number;
}
type Transport = (req: KickoffRequest) => Promise<{ status: number; text: string }>;

/** Tests swap the transport; production always uses fetch. */
let transport: Transport = async (req) => {
  const res = await fetch(req.url, {
    method: req.method,
    headers: {
      Accept: "application/json",
      ...(req.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(req.token ? { Authorization: `Bearer ${req.token}` } : {}),
    },
    body: req.body !== undefined ? JSON.stringify(req.body) : undefined,
    signal: AbortSignal.timeout(req.timeoutMs),
    cache: "no-store",
  });
  return { status: res.status, text: await res.text() };
};

export function setKickoffTransport(next: Transport) {
  const before = transport;
  transport = next;
  return () => {
    transport = before;
  };
}

type Answer = Record<string, unknown>;

const messageOf = (d: unknown): string => {
  if (!d || typeof d !== "object") return "";
  for (const k of ["message", "msg", "error"]) {
    const v = (d as Answer)[k];
    if (typeof v === "string" && v) return v;
  }
  return "";
};

function need(): KickoffConfig {
  const cfg = kickoffConfig();
  if (!cfg) throw new KickoffError("config", null, "Kickoff is not configured (KICKOFF_API_PASSWORD, KICKOFF_AGENT)");
  return cfg;
}

async function send(req: Omit<KickoffRequest, "timeoutMs"> & { timeoutMs?: number }): Promise<Answer> {
  let res: { status: number; text: string };
  try {
    res = await transport({ timeoutMs: 15_000, ...req });
  } catch (error) {
    const name = (error as { name?: string }).name;
    throw new KickoffError(name === "TimeoutError" || name === "AbortError" ? "timeout" : "network", null, error instanceof Error ? error.message : String(error));
  }
  let data: unknown = null;
  try {
    data = JSON.parse(res.text);
  } catch {
    // not JSON: reported below
  }
  if (res.status < 200 || res.status >= 300) throw new KickoffError("http", res.status, messageOf(data) || `HTTP ${res.status}`);
  if (!data || typeof data !== "object") throw new KickoffError("parse", res.status, `not JSON: ${res.text.slice(0, 120)}`);
  return data as Answer;
}

/* ---------- tokens ---------- */

type Held = { token: string; until: number };
let agentHeld: (Held & { key: string }) | null = null;
const memberHeld = new Map<string, Held>();
/**
 * Sign-ins under way: every call that finds a token stale at the same moment waits for the same one,
 * instead of each signing in (the agent's token runs out every five minutes, under load).
 */
let agentSigningIn: { key: string; token: Promise<string> } | null = null;
const memberSigningIn = new Map<string, Promise<string>>();

/** Drop every token held (tests, or after the configuration changed). */
export function forgetKickoffTokens() {
  agentHeld = null;
  agentSigningIn = null;
  memberHeld.clear();
  memberSigningIn.clear();
}

/** When a JWT expires (ms), from its payload; null when it does not say. */
function expiryOf(token: string): number | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/** The agent's gateway token, renewed a minute before its five minutes end; one sign-in at a time. */
async function agentToken(force: boolean): Promise<string> {
  const cfg = need();
  const key = `${cfg.gatewayUrl}|${cfg.apiUser}|${cfg.agent}`;
  if (!force && agentHeld?.key === key && Date.now() < agentHeld.until) return agentHeld.token;
  if (agentSigningIn?.key !== key) {
    const signing = { key, token: signInAgent(cfg, key) };
    agentSigningIn = signing;
    signing.token.then(
      () => (agentSigningIn === signing ? (agentSigningIn = null) : undefined),
      () => (agentSigningIn === signing ? (agentSigningIn = null) : undefined),
    );
  }
  return agentSigningIn.token;
}

async function signInAgent(cfg: KickoffConfig, key: string): Promise<string> {
  let data: Answer;
  try {
    data = await send({ method: "POST", url: `${cfg.gatewayUrl}auth/signin`, body: { username: cfg.apiUser, password: cfg.apiPassword, agentName: cfg.agent } });
  } catch (error) {
    throw new KickoffError("auth", error instanceof KickoffError ? error.status : null, `gateway sign-in failed: ${error instanceof Error ? error.message : error}`);
  }
  const token = (data.result as { accessToken?: unknown } | null)?.accessToken;
  if (data.status !== "SUCCESS" || typeof token !== "string" || !token) throw new KickoffError("auth", null, `gateway sign-in refused: ${messageOf(data)}`);
  agentHeld = { key, token, until: (expiryOf(token) ?? Date.now() + 300_000) - 60_000 };
  return token;
}

/** Answers that mean the token was not accepted (the call was refused before anything happened). */
const TOKEN_TROUBLE = /token|jwt|expired|unauthori[sz]ed|signature|bearer|permission/i;

/** A gateway call with the agent's token: a refused token is renewed once and the call repeated. */
async function gateway(method: "GET" | "POST", path: string, body?: unknown, timeoutMs?: number): Promise<Answer> {
  const cfg = need();
  for (let attempt = 0; ; attempt++) {
    const token = await agentToken(attempt > 0);
    try {
      const data = await send({ method, url: cfg.gatewayUrl + path, body, token, ...(timeoutMs ? { timeoutMs } : {}) });
      if (attempt === 0 && data.status === "ERROR" && TOKEN_TROUBLE.test(messageOf(data))) continue;
      return data;
    } catch (error) {
      if (attempt === 0 && error instanceof KickoffError && error.kind === "http" && (error.status === 401 || error.status === 403)) continue;
      throw error;
    }
  }
}

/* ---------- players ---------- */

/**
 * A player's credit (satang); null when Kickoff does not know the player under this agent. `timeoutMs`:
 * a screen that only shows the balance gives up sooner than the 15 seconds a money move waits.
 */
export async function playerInfo(username: string, opts: { timeoutMs?: number } = {}): Promise<{ username: string; balance: number } | null> {
  const data = await gateway("GET", `users/info?username=${encodeURIComponent(username)}`, undefined, opts.timeoutMs);
  if (data.status !== "SUCCESS") {
    if (/forbidden|not found|not exist/i.test(messageOf(data))) return null;
    throw new KickoffError("api", null, messageOf(data) || "users/info failed");
  }
  const r = data.result as Answer | null;
  const balance = bahtToSatang(r?.credit);
  if (!r || balance === null) throw new KickoffError("parse", null, "users/info answered without credit");
  return { username: typeof r.username === "string" && r.username ? r.username : username, balance };
}

export interface NewPlayer {
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  tel: string;
  accNo: string;
  accName: string;
}

/** Register a player under the agent with no credit. Throws KickoffError (`isTakenError` when the name exists). */
export async function registerPlayer(p: NewPlayer): Promise<void> {
  const cfg = need();
  const data = await gateway("POST", "users/register", {
    upLine: cfg.agent,
    username: p.username,
    password: p.password,
    firstName: p.firstName,
    lastName: p.lastName,
    tel: p.tel,
    lineId: "",
    bankId: 0,
    accNo: p.accNo,
    accName: p.accName,
    credit: 0,
  });
  if (data.status !== "SUCCESS") throw new KickoffError("api", null, messageOf(data) || "register failed");
}

export type TransferOutcome =
  | { status: "done" }
  /** refused before anything moved */
  | { status: "failed"; reason: "insufficient" | "rejected"; message: string }
  /** no clear answer: look it up in the history before deciding */
  | { status: "unknown"; message: string };

const SHORT = /credit|balance|not enough|insufficient|ไม่พอ|เครดิต/i;

/**
 * Move `satang` (whole baht) into ("deposit") or out of ("withdraw") a player's credit. Never throws for an
 * answer Kickoff gave or one that never came: only "failed" is safe to undo without the history.
 */
export async function transfer(username: string, type: "deposit" | "withdraw", satang: number): Promise<TransferOutcome> {
  const amount = satangToBaht(satang);
  if (amount <= 0) throw new RangeError("amount must be positive");
  let data: Answer;
  try {
    data = await gateway("POST", "users/finance", { username, type, amount });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Configuration or sign-in trouble: the transfer itself was never sent.
    if (error instanceof KickoffError && (error.kind === "config" || error.kind === "auth")) return { status: "failed", reason: "rejected", message };
    return { status: "unknown", message };
  }
  if (data.status === "SUCCESS") return { status: "done" };
  const message = messageOf(data) || "refused";
  return { status: "failed", reason: SHORT.test(message) ? "insufficient" : "rejected", message };
}

/* ---------- history and figures ---------- */

export interface HistoryEntry {
  type: "deposit" | "withdraw";
  /** satang, always positive */
  amount: number;
  at: number;
  /** Kickoff's id for the row, or a fingerprint of it when there is none */
  ref: string;
}

const rowsOf = (result: unknown): unknown[] | null => {
  if (Array.isArray(result)) return result;
  const content = result && typeof result === "object" ? (result as Answer).content : undefined;
  return Array.isArray(content) ? content : null;
};

const pick = (o: Answer, names: string[]) => {
  for (const n of names) if (o[n] !== undefined && o[n] !== null && o[n] !== "") return o[n];
  return undefined;
};

function kindOf(v: unknown): HistoryEntry["type"] | null {
  if (typeof v !== "string") return null;
  if (/deposit|ฝาก/i.test(v)) return "deposit";
  if (/withdraw|ถอน/i.test(v)) return "withdraw";
  return null;
}

/**
 * Rows of `users/finance` history, read under whatever names Kickoff uses; rows of other kinds are left
 * out. Null when it is not a list, or when any row has no readable amount or time: a history this code
 * does not understand must never read as "no such transfer", or a transfer Kickoff applied gets undone.
 */
export function parseHistory(result: unknown): HistoryEntry[] | null {
  const rows = rowsOf(result);
  if (!rows) return null;
  const out: HistoryEntry[] = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const o = row as Answer;
    const amount = bahtToSatang(pick(o, ["amount", "credit", "value"]));
    const at = parseTime(pick(o, ["createdDate", "createDate", "created_at", "createdAt", "date", "transDate", "time", "timestamp"]));
    if (amount === null || at === null) return null;
    const type = kindOf(pick(o, ["type", "transType", "transactionType", "action"]));
    if (!type) continue;
    const id = pick(o, ["id", "transId", "transactionId", "ref"]);
    const abs = Math.abs(amount);
    out.push({ type, amount: abs, at, ref: id !== undefined ? String(id) : `${type}:${abs}:${at}` });
  }
  return out;
}

const query = (params: Record<string, string>) =>
  Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");

/** A player's deposits and withdrawals between two times; [] when there are none, null when it could not be read. */
export async function history(username: string, fromMs: number, toMs: number): Promise<HistoryEntry[] | null> {
  let data: Answer;
  try {
    data = await gateway("GET", `users/finance?${query({ username, startDate: bkkStamp(fromMs), endDate: bkkStamp(toMs) })}`);
  } catch {
    return null;
  }
  if (data.status !== "SUCCESS") return /not found/i.test(messageOf(data)) ? [] : null;
  return parseHistory(data.result);
}

export interface DayFigure {
  username: string;
  /** bets, satang */
  bets: number;
}

/** Rows of the agent's daily report, read under whatever names Kickoff uses. Null when it is not a list. */
export function parseFigures(result: unknown): DayFigure[] | null {
  const rows = rowsOf(result);
  if (!rows) return null;
  const out: DayFigure[] = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const o = row as Answer;
    const username = pick(o, ["username", "userName", "user", "playerName"]);
    const bets = bahtToSatang(pick(o, ["turnover", "turnOver", "validAmount", "validBet", "betAmount", "bet", "totalBet"]));
    if (typeof username !== "string" || !username || bets === null) continue;
    out.push({ username, bets: Math.abs(bets) });
  }
  return out;
}

/** Every player's bets on one Bangkok day ("YYYY-MM-DD"); null when it could not be read. */
export async function dayFigures(day: string): Promise<DayFigure[] | null> {
  let data: Answer;
  try {
    data = await gateway("GET", `users/turn?${query({ startDate: day, endDate: day })}`);
  } catch {
    return null;
  }
  return data.status === "SUCCESS" ? parseFigures(data.result) : null;
}

/* ---------- the lobby ---------- */

export interface KickoffProvider {
  lobbyId: number;
  name: string;
  /** 0 slot, 1 casino, 3 fishing or table game, 4 sport, 5 lotto */
  typeCode: number | null;
  kickoffType: string;
  prefix: string | null;
  /** Kickoff lists the provider's games (otherwise launching opens the provider's own lobby) */
  hasGames: boolean;
  maintenance: boolean;
  position: number | null;
}

/** Every provider Kickoff offers (the public list, no sign-in needed). */
export async function listProviders(): Promise<KickoffProvider[]> {
  const cfg = need();
  const data = await send({ method: "GET", url: `${cfg.lobbyUrl}v1/public/lobby` });
  if (data.message !== "SUCCESS" || !Array.isArray(data.result)) throw new KickoffError("api", null, messageOf(data) || "provider list failed");
  const out: KickoffProvider[] = [];
  for (const p of data.result) {
    if (!p || typeof p !== "object") continue;
    const o = p as Answer;
    const lobbyId = Number(o.lobbyId);
    const name = typeof o.lobbyName === "string" ? o.lobbyName.trim() : "";
    if (!Number.isInteger(lobbyId) || lobbyId <= 0 || !name) continue;
    out.push({
      lobbyId,
      name,
      typeCode: typeof o.gameTypeCode === "number" ? o.gameTypeCode : null,
      kickoffType: typeof o.gameType === "string" ? o.gameType : "",
      prefix: typeof o.prefix === "string" && o.prefix ? o.prefix : null,
      hasGames: o.gameList === true,
      maintenance: o.maintainance === true,
      position: typeof o.position === "number" ? o.position : null,
    });
  }
  return out;
}

export interface PlayerLogin {
  username: string;
  password: string;
}

/** A player's lobby token, kept until a quarter of its life (at most a day) is left; one sign-in at a time. */
async function memberToken(p: PlayerLogin, force: boolean): Promise<string> {
  const cfg = need();
  const key = `${cfg.lobbyUrl}|${p.username}`;
  const held = memberHeld.get(key);
  if (!force && held && Date.now() < held.until) return held.token;
  let signing = memberSigningIn.get(key);
  if (!signing) {
    signing = signInMember(cfg, p, key).finally(() => memberSigningIn.delete(key));
    memberSigningIn.set(key, signing);
  }
  return signing;
}

async function signInMember(cfg: KickoffConfig, p: PlayerLogin, key: string): Promise<string> {
  const data = await send({ method: "POST", url: `${cfg.lobbyUrl}v1/auth/signin`, body: { username: p.username, password: p.password } });
  const token = (data.result as { bearerToken?: unknown } | null)?.bearerToken;
  if (data.message !== "SUCCESS" || typeof token !== "string" || !token) throw new KickoffError("auth", null, `lobby sign-in refused: ${messageOf(data)}`);
  const now = Date.now();
  const exp = expiryOf(token);
  const life = exp ? exp - now : 3_600_000;
  if (memberHeld.size >= 10_000) memberHeld.clear();
  memberHeld.set(key, { token, until: now + life - Math.min(86_400_000, life / 4) });
  return token;
}

/** A lobby call with the player's token: a refused token (401/403, or 500) is renewed once and the call repeated. */
async function lobbyCall(p: PlayerLogin, path: string, body: unknown): Promise<Answer> {
  const cfg = need();
  for (let attempt = 0; ; attempt++) {
    const token = await memberToken(p, attempt > 0);
    try {
      return await send({ method: "POST", url: cfg.lobbyUrl + path, body, token, timeoutMs: 20_000 });
    } catch (error) {
      if (attempt === 0 && error instanceof KickoffError && error.kind === "http" && [401, 403, 500].includes(error.status ?? 0)) continue;
      throw error;
    }
  }
}

export interface CatalogGame {
  code: string;
  name: string;
  image: string | null;
  kind: string | null;
}

/** A provider's games (only providers with `hasGames`). Names fall back to the game code. */
export async function gameList(p: PlayerLogin, lobbyId: number): Promise<CatalogGame[]> {
  const data = await lobbyCall(p, "v1/lobby/game-list", { lobbyId });
  // Some providers marked with a list answer SUCCESS with none: they have no games to show.
  if (data.message === "SUCCESS" && (data.result === null || data.result === undefined)) return [];
  if (data.message !== "SUCCESS" || !Array.isArray(data.result)) throw new KickoffError("api", null, messageOf(data) || "game list failed");
  const out: CatalogGame[] = [];
  for (const g of data.result) {
    if (!g || typeof g !== "object") continue;
    const o = g as Answer;
    const code = String(o.gameCode ?? "").trim();
    if (!code) continue;
    // Some providers send pictures without a scheme ("//host/path", Joker): read as https.
    const image =
      [o.gameImage, o.gameImage1, o.gameImage2]
        .map((v) => (typeof v === "string" && v.startsWith("//") ? `https:${v}` : v))
        .find((v): v is string => typeof v === "string" && /^https?:\/\//i.test(v)) ?? null;
    out.push({
      code,
      name: (typeof o.gameName === "string" && o.gameName.trim()) || code,
      image,
      kind: typeof o.gameType === "string" && o.gameType ? o.gameType : null,
    });
  }
  return out;
}

export interface LaunchArgs {
  lobbyId: number;
  /** "" for providers without a game list: Kickoff opens the provider's own lobby */
  gameCode: string;
  mobile: boolean;
  ip: string;
  /** where the game's home button leads */
  homePage: string;
}

/** The address that opens a game for the player (signed in to the provider through Kickoff). */
export async function launchUrl(p: PlayerLogin, args: LaunchArgs): Promise<string> {
  const data = await lobbyCall(p, "v1/lobby/launch", args);
  const url = data.result;
  if (data.message !== "SUCCESS" || typeof url !== "string" || !/^https?:\/\//i.test(url)) throw new KickoffError("api", null, messageOf(data) || "Kickoff sent no game address");
  return url;
}
