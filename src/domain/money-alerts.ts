/**
 * The alerts finance staff get on every back-office page when a deposit or withdrawal comes in
 * (components/admin/staff-alerts.tsx): a card per item, raised once, taken down when the item no longer
 * waits. Pure: the items come from services/money-alerts.ts every few seconds.
 *
 *  - deposit: a deposit waiting to be checked;
 *  - notice: money in from LINE that no deposit took, to match or to close;
 *  - credited: a deposit credited by itself (QR paid, or matched from LINE): news, nothing to do;
 *  - withdrawal: a withdrawal waiting to be paid.
 */

export const ALERT_KINDS = ["deposit", "notice", "credited", "withdrawal"] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

export interface MoneyAlert {
  /** kind and number: a deposit credited by itself after it waited is news of its own ("credited:12") */
  key: string;
  kind: AlertKind;
  /** the deposit's, withdrawal's or money-in's number */
  id: number;
  /** satang */
  amount: number;
  /** when it came in (a credited deposit: when it was credited), epoch ms */
  at: number;
  /** the member's name; the payer's, as the bank wrote it, for money in from LINE */
  who: string | null;
  /** the payment gateway a QR deposit came through */
  gateway: string | null;
  /** a bank code (banks.ts): the member's bank, or the bank to pay a withdrawal into */
  bank: string | null;
  /** the last digits of the account to pay a withdrawal into */
  account: string | null;
}

/** Staff act on these, so they stay up until handled (or closed); a deposit credited by itself is only news. */
export const needsStaff = (kind: AlertKind): boolean => kind !== "credited";

/** How many keys a session remembers: far more than ever wait at once. */
export const SEEN_KEEP = 500;

/**
 * The alerts to raise from a check's waiting items: the ones not seen before, in the check's order (newest
 * first). The first check of a session (`seen` null) raises nothing: what already waits is on the screen and
 * in the menu's counts; it is only learnt. `seen` comes back with the new keys, the newest SEEN_KEEP kept.
 */
export function freshAlerts(seen: readonly string[] | null, items: readonly MoneyAlert[]): { fresh: MoneyAlert[]; seen: string[] } {
  const known = new Set(seen ?? []);
  const fresh = items.filter((a) => !known.has(a.key));
  if (fresh.length === 0) return { fresh: [], seen: [...(seen ?? [])] };
  const next = [...(seen ?? []), ...fresh.map((a) => a.key)].slice(-SEEN_KEEP);
  return { fresh: seen === null ? [] : fresh, seen: next };
}

/** The alerts still up after a check: one staff act on comes down once its item no longer waits, whoever handled it. */
export function stillUp(shown: readonly MoneyAlert[], items: readonly MoneyAlert[]): MoneyAlert[] {
  const waiting = new Set(items.map((a) => a.key));
  return shown.filter((a) => !needsStaff(a.kind) || waiting.has(a.key));
}

/**
 * Where an alert's button leads: its list, opened on it. Deposits and withdrawals by their number (found in
 * any period and status, so one handled meanwhile still shows), money in from LINE by its amount among what
 * waits to be checked (it has no number staff search by).
 */
export function alertHref(a: Pick<MoneyAlert, "kind" | "id" | "amount">): string {
  if (a.kind === "withdrawal") return `/withdrawals?view=all&q=WD${a.id}`;
  if (a.kind === "notice") return `/deposits?view=review&q=${(a.amount / 100).toFixed(2)}`;
  return `/deposits?view=all&q=DP${a.id}`;
}
