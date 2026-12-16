import "server-only";
import { io } from "next/cache";
import { readReference } from "@/domain/reference";
import { q, q1, tolerateMissingColumn, tolerateMissingTable } from "@/server/db";
import { can } from "@/server/services/employee-auth";
import { requireEmployee } from "@/server/session";
import { contactView } from "./admin";

/** "?, ?" for a list of values. */
const marks = (n: number) => Array.from({ length: n }, () => "?").join(", ");

/**
 * What a reference staff paste stands for: a deposit (its number, its gateway reference or transaction, or
 * its old name DP000123), a withdrawal (its number, its payout reference, or WD000123), an AMB game
 * transaction (what its callbacks did to the member's balance), and every money movement written for them.
 * A UUID is found in either of its forms. Exact matches only, on indexed columns.
 */
export async function lookupReference(typed: string) {
  const viewer = await requireEmployee("finance.view");
  await io();
  const { query, forms, refs: named, legacy } = readReference(typed);
  /** links to member pages only for staff who may open them */
  const members = can(viewer, "members.view");
  const empty = { query, members, gameMoves: [], deposits: [], withdrawals: [], ledger: [] };
  if (!query) return empty;
  const view = contactView(viewer);
  const dp = legacy?.kind === "DP" ? legacy.id : null;
  const wd = legacy?.kind === "WD" ? legacy.id : null;
  const reward = legacy?.kind === "WH" ? "wheel_spins" : legacy?.kind === "RD" ? "member_redemptions" : null;

  // The request it names first: its lines are written under its number, whichever of its references was pasted.
  const [deposits, withdrawals, rewarded] = await Promise.all([
    tolerateMissingColumn(
      () =>
        q<{
          id: number;
          ref: string | null;
          user_id: number;
          amount: number;
          status: string;
          method: string | null;
          gateway_ref: string | null;
          gateway_txn_id: string | null;
          gateway_status: string | null;
          note: string | null;
          created_at: number;
          reviewed_at: number | null;
          name: string;
          phone: string | null;
          gateway: string | null;
        }>(
          `SELECT d.id, d.ref, d.user_id, d.amount, d.status, d.method, d.gateway_ref, d.gateway_txn_id, d.gateway_status, d.note, d.created_at, d.reviewed_at,
                  u.name, u.phone, g.name AS gateway
           FROM deposits d JOIN users u ON u.id = d.user_id LEFT JOIN payment_gateways g ON g.id = d.gateway_id
           WHERE d.ref IN (${marks(forms.length)}) OR d.gateway_ref IN (${marks(forms.length)}) OR d.gateway_txn_id IN (${marks(forms.length)})${dp !== null ? " OR d.id = ?" : ""} LIMIT 5`,
          ...forms,
          ...forms,
          ...forms,
          ...(dp !== null ? [dp] : []),
        ),
      [],
    ),
    tolerateMissingColumn(
      () =>
        q<{
          id: number;
          ref: string | null;
          user_id: number;
          amount: number;
          status: string;
          payout_method: string | null;
          payout_ref: string | null;
          payout_status: string | null;
          note: string | null;
          created_at: number;
          reviewed_at: number | null;
          name: string;
          phone: string | null;
          gateway: string | null;
        }>(
          `SELECT w.id, w.ref, w.user_id, w.amount, w.status, w.payout_method, w.payout_ref, w.payout_status, w.note, w.created_at, w.reviewed_at,
                  u.name, u.phone, g.name AS gateway
           FROM withdrawals w JOIN users u ON u.id = w.user_id LEFT JOIN payment_gateways g ON g.id = w.payout_gateway_id
           WHERE w.ref IN (${marks(forms.length)}) OR w.payout_ref IN (${marks(forms.length)})${wd !== null ? " OR w.id = ?" : ""} LIMIT 5`,
          ...forms,
          ...forms,
          ...(wd !== null ? [wd] : []),
        ),
      [],
    ),
    // A wheel spin or a reward redemption has no record of its own here, only its lines.
    reward && legacy ? tolerateMissingColumn(() => q1<{ ref: string | null }>(`SELECT ref FROM ${reward} WHERE id = ?`, legacy.id), undefined) : undefined,
  ]);
  const refs = [...new Set([...named, ...deposits.map((d) => d.ref), ...withdrawals.map((w) => w.ref), rewarded?.ref].filter((r): r is string => !!r))];

  const [gameMoves, ledger] = await Promise.all([
    // What AMB's callbacks did under this transaction id (the provider's own id, as typed).
    tolerateMissingTable(
      () =>
        q<{
          id: number;
          user_id: number;
          product_id: string;
          txn_id: string;
          action: string;
          amount: number;
          shortfall: number;
          balance_after: number;
          request_id: string | null;
          created_at: number;
          name: string;
          phone: string | null;
        }>(
          `SELECT m.id, m.user_id, m.product_id, m.txn_id, m.action, m.amount, m.shortfall, m.balance_after, m.request_id, m.created_at, u.name, u.phone
           FROM game_moves m JOIN users u ON u.id = m.user_id
           WHERE m.txn_id IN (${marks(forms.length)}) ORDER BY m.id DESC LIMIT 20`,
          ...forms,
        ),
      [],
    ),
    q<{
      id: number;
      user_id: number;
      wallet: string;
      type: string;
      amount: number;
      balance_after: number;
      ref: string;
      note: string | null;
      created_at: number;
      name: string;
      phone: string | null;
      staff: string | null;
    }>(
      `SELECT t.id, t.user_id, t.wallet, t.type, t.amount, t.balance_after, t.ref, t.note, t.created_at, u.name, u.phone, s.name AS staff
       FROM transactions t JOIN users u ON u.id = t.user_id LEFT JOIN employees s ON s.id = t.actor_id
       WHERE t.ref IN (${marks(refs.length)}) ORDER BY t.id DESC LIMIT 50`,
      ...refs,
    ),
  ]);

  const person = <T extends { phone: string | null }>(r: T) => ({ ...r, phone: view.phone(r.phone) });
  return {
    query,
    members,
    gameMoves: gameMoves.map((m) =>
      person({ ...m, amount: Number(m.amount), shortfall: Number(m.shortfall), balance_after: Number(m.balance_after), created_at: Number(m.created_at) }),
    ),
    deposits: deposits.map((d) => person({ ...d, amount: Number(d.amount) })),
    withdrawals: withdrawals.map((w) => person({ ...w, amount: Number(w.amount) })),
    ledger: ledger.map((r) => person({ ...r, amount: Number(r.amount), balance_after: Number(r.balance_after) })),
  };
}

export type Lookup = Awaited<ReturnType<typeof lookupReference>>;
