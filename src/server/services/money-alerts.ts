import "server-only";
import { DAY } from "@/core/rules/time";
import type { MoneyAlert } from "@/domain/money-alerts";
import { q, tolerateMissingTable } from "@/server/db";

/*
 * What the finance staff's alerts are made of (domain/money-alerts.ts), read every few seconds: everything
 * that waits for them, as their lists show it (simulated members left out), and the deposits credited by
 * themselves in the last minutes. Newest first. The alerts raise what is new and take down what was handled.
 */

/** How long a deposit credited by itself stays news. */
export const CREDITED_NEWS_MS = 3 * 60_000;
/** The newest of each kind: far more than ever come in between two checks. */
const PER_KIND = 30;

type DepositRow = { id: number; amount: number; at: number; name: string | null; gateway: string | null; bank: string | null };

export async function waitingAlerts(now = Date.now()): Promise<MoneyAlert[]> {
  const [waiting, credited, notices, withdrawals] = await Promise.all([
    q<DepositRow>(
      `SELECT d.id, d.amount, d.created_at AS at, u.name, g.name AS gateway, u.bank_code AS bank
       FROM deposits d JOIN users u ON u.id = d.user_id LEFT JOIN payment_gateways g ON g.id = d.gateway_id
       WHERE d.status = 'pending' AND u.is_simulated = 0 ORDER BY d.id DESC LIMIT ${PER_KIND}`,
    ),
    // Credited with no staff member: the gateway confirmed a QR payment, or money in from LINE matched it.
    // (A deposit is credited within the day it is made; that bound keeps the read on the time index.)
    q<DepositRow>(
      `SELECT d.id, d.amount, d.reviewed_at AS at, u.name, g.name AS gateway, u.bank_code AS bank
       FROM deposits d JOIN users u ON u.id = d.user_id LEFT JOIN payment_gateways g ON g.id = d.gateway_id
       WHERE d.created_at >= ? AND d.status = 'approved' AND d.reviewed_by IS NULL AND d.reviewed_at >= ? AND u.is_simulated = 0
       ORDER BY d.reviewed_at DESC LIMIT ${PER_KIND}`,
      now - DAY,
      now - CREDITED_NEWS_MS,
    ),
    // (none before the table of money in from LINE exists)
    tolerateMissingTable(
      () =>
        q<{ id: number; amount: number | null; at: number; from_name: string | null; from_bank: string | null }>(
          `SELECT id, amount, received_at AS at, from_name, from_bank FROM bank_notices
           WHERE status = 'review' AND deposit_id IS NULL AND kind = 'incoming' ORDER BY id DESC LIMIT ${PER_KIND}`,
        ),
      [],
    ),
    q<{ id: number; amount: number; at: number; name: string | null; bank_code: string | null; bank_account: string | null }>(
      `SELECT w.id, w.amount, w.created_at AS at, u.name, w.bank_code, w.bank_account FROM withdrawals w JOIN users u ON u.id = w.user_id
       WHERE w.status = 'pending' AND u.is_simulated = 0 ORDER BY w.id DESC LIMIT ${PER_KIND}`,
    ),
  ]);
  const deposit = (kind: "deposit" | "credited") => (d: DepositRow) => ({
    key: `${kind}:${d.id}`,
    kind,
    id: Number(d.id),
    amount: Number(d.amount),
    at: Number(d.at),
    who: d.name,
    gateway: d.gateway,
    bank: d.bank,
    account: null,
  });
  const items: MoneyAlert[] = [
    ...waiting.map(deposit("deposit")),
    ...credited.map(deposit("credited")),
    ...notices.map((n) => ({
      key: `notice:${n.id}`,
      kind: "notice" as const,
      id: Number(n.id),
      amount: Number(n.amount ?? 0),
      at: Number(n.at),
      who: [n.from_name, n.from_bank].filter(Boolean).join(" · ") || null,
      gateway: null,
      bank: null,
      account: null,
    })),
    ...withdrawals.map((w) => ({
      key: `withdrawal:${w.id}`,
      kind: "withdrawal" as const,
      id: Number(w.id),
      amount: Number(w.amount),
      at: Number(w.at),
      who: w.name,
      gateway: null,
      bank: w.bank_code,
      account: w.bank_account ? w.bank_account.replace(/\D/g, "").slice(-4) || null : null,
    })),
  ];
  return items.sort((a, b) => b.at - a.at);
}
