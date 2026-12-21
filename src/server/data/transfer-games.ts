import "server-only";
// Authorization lives here, next to the data (see data/admin.ts).
import { io } from "next/cache";
import { addDays, dayKey, dayStartMs } from "@/core/rules/time";
import { redact } from "@/domain/redact";
import { readTransferGames, type TransferGameSetting } from "@/domain/transfer-games";
import { q, q1, tolerateMissingTable } from "@/server/db";
import { contactView } from "@/server/data/admin";
import { gameSecretReady } from "@/server/game-secret";
import { can } from "@/server/services/employee-auth";
import { getSettings } from "@/server/services/settings";
import { PENDING_GRACE, type MoveReason, type TransferAccountRow, type TransferMoveRow } from "@/server/services/transfer-games";
import { lastTransferSync, type ProductSync } from "@/server/services/transfer-stats";
import { requireEmployee } from "@/server/session";
import {
  bahtPerCredit,
  getAgent,
  getUser,
  PRODUCT_NAME,
  reportsReady,
  TRANSFER_PRODUCTS,
  transferHidden,
  transferReady,
  type TransferProduct,
} from "@/server/transfer-api";

/*
 * What the back office shows about Pussy888 and 918Kiss: the page under the games menu (each product's
 * connection, the agent's credit, the switch and download links members see, the moves that need a look,
 * play per day) and the panel on a member's page (their accounts, the credit in them, their moves).
 *
 * The games' own messages can name the agent account or the API's address: they are redacted before any
 * screen sees them, and a failing game only blanks its own box (the error stays in the server log).
 */

/** A move as the screens list it. Money in satang: positive into the game, negative out of it. */
export interface AdminMove {
  id: number;
  orderId: string;
  product: TransferProduct;
  userId: number;
  /** the member's name and phone (masked for staff who may not contact members); null on the member's own page */
  name: string | null;
  phone: string | null;
  username: string;
  amount: number;
  reason: MoveReason;
  status: TransferMoveRow["status"];
  code: number | null;
  message: string | null;
  /** the credit the game said the account had after the move, satang */
  gameBalance: number | null;
  checks: number;
  createdAt: number;
  finishedAt: number | null;
  /** the staff member who moved it or settled it */
  staff: string | null;
  /** open (not confirmed by the game) and past the wait the automatic checks get first: staff may settle it */
  settleable: boolean;
}

type MoveJoin = TransferMoveRow & { name?: string; phone?: string | null; staff: string | null };

function shapeMove(m: MoveJoin, now: number, phone: (p: string | null) => string | null): AdminMove {
  const open = m.status === "pending" || m.status === "unknown";
  return {
    id: Number(m.id),
    orderId: m.order_id,
    product: m.product,
    userId: Number(m.user_id),
    name: m.name ?? null,
    phone: m.phone === undefined ? null : phone(m.phone),
    username: m.username,
    amount: Number(m.amount),
    reason: m.reason,
    status: m.status,
    code: m.code === null ? null : Number(m.code),
    message: redact(m.message, transferHidden()),
    gameBalance: m.game_balance === null ? null : Number(m.game_balance),
    checks: Number(m.checks),
    createdAt: Number(m.created_at),
    finishedAt: m.finished_at === null ? null : Number(m.finished_at),
    staff: m.staff,
    settleable: open && now - Number(m.updated_at) >= PENDING_GRACE,
  };
}

/** Before the back office's migration 33 the tables are not there: the screens say so instead of failing. */
const tablesReady = () => tolerateMissingTable(async () => (await q1("SELECT 1 AS x FROM transfer_moves LIMIT 1"), true), false);

export type AgentState = { ok: true; balance: number; credits: number } | { ok: false };

export interface AdminTransferProduct {
  id: TransferProduct;
  name: string;
  /** this server has the product's keys */
  configured: boolean;
  /** the game's reports can be read: unconfirmed moves settle themselves and play counts toward turnover */
  reports: boolean;
  /** baht per credit */
  rate: number;
  /** the agent's own credit (what members' moves in come out of), read live; null when not configured */
  agent: AgentState | null;
  accounts: { total: number; disabled: number };
  /** money moved today, satang */
  today: { into: number; out: number };
  /** what staff set: shown on the member site, and the app's download links */
  setting: TransferGameSetting;
  /** the last reading of the game's reports */
  sync: ProductSync | null;
}

/** The Pussy888 / 918Kiss page. */
export async function getAdminTransferGames() {
  const viewer = await requireEmployee("games.manage");
  await io();
  const now = Date.now();
  const [settings, ready] = await Promise.all([getSettings(), tablesReady()]);
  const setting = readTransferGames(settings.transferGames);
  const agents = await Promise.all(
    TRANSFER_PRODUCTS.map((p) =>
      transferReady(p)
        ? getAgent(p).then(
            (a): AgentState => ({ ok: true, balance: a.balance, credits: a.credits }),
            (error: unknown): AgentState => (
              console.error(`[transfer] ${PRODUCT_NAME[p]} agent:`, error instanceof Error ? error.message : error),
              { ok: false }
            ),
          )
        : Promise.resolve(null),
    ),
  );
  const empty = { accounts: [], today: [], open: [], recent: [], daily: [], sync: null };
  const data = ready
    ? await (async () => {
        const [accounts, today, open, recent, daily, sync] = await Promise.all([
          q<{ product: TransferProduct; n: number; disabled: number | null }>(
            "SELECT product, COUNT(*) AS n, SUM(status = 'disabled') AS disabled FROM transfer_accounts GROUP BY product",
          ),
          q<{ product: TransferProduct; into: number | null; out: number | null }>(
            `SELECT product, SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) AS \`into\`, SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END) AS \`out\`
             FROM transfer_moves WHERE status = 'done' AND created_at >= ? GROUP BY product`,
            dayStartMs(dayKey(now)),
          ),
          q<MoveJoin>(
            `SELECT m.*, u.name, u.phone, COALESCE(s.username, s.name) AS staff FROM transfer_moves m JOIN users u ON u.id = m.user_id
             LEFT JOIN employees s ON s.id = m.actor_id WHERE m.status IN ('pending','unknown') ORDER BY m.id LIMIT 100`,
          ),
          q<MoveJoin>(
            `SELECT m.*, u.name, u.phone, COALESCE(s.username, s.name) AS staff FROM transfer_moves m JOIN users u ON u.id = m.user_id
             LEFT JOIN employees s ON s.id = m.actor_id ORDER BY m.id DESC LIMIT 50`,
          ),
          q<{ day_key: string; product: TransferProduct; players: number; bets: number | null; house: number | null }>(
            `SELECT day_key, product, COUNT(*) AS players, SUM(bets) AS bets, SUM(house_win) AS house FROM transfer_game_days
             WHERE day_key >= ? AND bets > 0 GROUP BY day_key, product ORDER BY day_key DESC, product`,
            addDays(dayKey(now), -13),
          ),
          lastTransferSync(),
        ]);
        return { accounts, today, open, recent, daily, sync };
      })()
    : empty;
  const view = contactView(viewer);
  const products: AdminTransferProduct[] = TRANSFER_PRODUCTS.map((id, i) => {
    const acc = data.accounts.find((a) => a.product === id);
    const moved = data.today.find((t) => t.product === id);
    return {
      id,
      name: PRODUCT_NAME[id],
      configured: transferReady(id),
      reports: reportsReady(id),
      rate: bahtPerCredit(id),
      agent: agents[i],
      accounts: { total: Number(acc?.n ?? 0), disabled: Number(acc?.disabled ?? 0) },
      today: { into: Number(moved?.into ?? 0), out: Number(moved?.out ?? 0) },
      setting: setting[id],
      sync: data.sync?.products[id] ?? null,
    };
  });
  return {
    /** the tables exist (the back office's migration 33 ran) */
    ready,
    /** game passwords can be sealed and read (GAME_SECRET_KEY) */
    secretReady: gameSecretReady(),
    products,
    /** when the reports were last read */
    syncedAt: data.sync?.at ?? null,
    open: data.open.map((m) => shapeMove(m, now, view.phone)),
    recent: data.recent.map((m) => shapeMove(m, now, view.phone)),
    daily: data.daily.map((d) => ({
      day: d.day_key,
      product: d.product,
      players: Number(d.players),
      bets: Number(d.bets ?? 0),
      houseWin: Number(d.house ?? 0),
    })),
    can: { adjust: can(viewer, "members.adjust") },
  };
}

export type LiveAccount = { ok: true; balance: number; credits: number; inGame: boolean; active: boolean } | { ok: false; missing: boolean };

/** A member's Pussy888 and 918Kiss: their accounts with the credit in them (read live), their moves, their play. */
export async function getMemberTransferGames(userId: number) {
  const viewer = await requireEmployee("members.view");
  await io();
  const now = Date.now();
  if (!(await tablesReady())) return null;
  const [accounts, moves, days] = await Promise.all([
    q<TransferAccountRow>(
      "SELECT user_id, product, username, NULL AS password_enc, status, created_at, updated_at FROM transfer_accounts WHERE user_id = ?",
      userId,
    ),
    q<MoveJoin>(
      `SELECT m.*, COALESCE(s.username, s.name) AS staff FROM transfer_moves m LEFT JOIN employees s ON s.id = m.actor_id
       WHERE m.user_id = ? ORDER BY m.id DESC LIMIT 20`,
      userId,
    ),
    q<{ product: TransferProduct; bets: number | null; house: number | null; n: number }>(
      "SELECT product, SUM(bets) AS bets, SUM(house_win) AS house, COUNT(*) AS n FROM transfer_game_days WHERE user_id = ? AND day_key >= ? AND bets > 0 GROUP BY product",
      userId,
      addDays(dayKey(now), -29),
    ),
  ]);
  // Asked in parallel; a slow or failing game only blanks its own box.
  const live = await Promise.all(
    accounts.map((a) =>
      transferReady(a.product)
        ? getUser(a.product, a.username).then(
            (u): LiveAccount => (u ? { ok: true, balance: u.balance, credits: u.credits, inGame: u.inGame, active: u.active } : { ok: false, missing: true }),
            (error: unknown): LiveAccount => (
              console.error(`[transfer] ${PRODUCT_NAME[a.product]} ${a.username}:`, error instanceof Error ? error.message : error),
              { ok: false, missing: false }
            ),
          )
        : Promise.resolve<LiveAccount>({ ok: false, missing: false }),
    ),
  );
  return {
    products: TRANSFER_PRODUCTS.map((id) => {
      const i = accounts.findIndex((a) => a.product === id);
      const a = i >= 0 ? accounts[i] : null;
      const played = days.find((d) => d.product === id);
      return {
        id,
        name: PRODUCT_NAME[id],
        configured: transferReady(id),
        reports: reportsReady(id),
        rate: bahtPerCredit(id),
        account: a ? { username: a.username, status: a.status, createdAt: Number(a.created_at), live: live[i] } : null,
        /** the last 30 days of play, from the game's reports */
        days30: { bets: Number(played?.bets ?? 0), houseWin: Number(played?.house ?? 0), days: Number(played?.n ?? 0) },
      };
    }),
    moves: moves.map((m) => shapeMove(m, now, (p) => p)),
    secretReady: gameSecretReady(),
    can: {
      /** open the account, see and reset its password, lock it */
      game: can(viewer, "games.manage"),
      /** move the member's money in and out of the games */
      adjust: can(viewer, "members.adjust"),
    },
  };
}
