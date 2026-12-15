import { uuidForms } from "./uuid";

/** The requests that have a number: deposits, withdrawals, lucky-wheel spins and reward redemptions. */
export const REQUEST_KINDS = ["DP", "WD", "WH", "RD"] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];

/**
 * "DP000123": a request's name before requests had numbers of their own (migration 27), made from its row
 * id. Lines written under it (the statement, Kickoff transfers, bank and point moves) carry the number now.
 */
export const legacyRef = (kind: RequestKind, id: number) => `${kind}${String(id).padStart(6, "0")}`;

/**
 * A request's number: the UUIDv7 it was given when it was made. A row the code from before wrote has none
 * until the back office next starts (services/request-refs.ts), and goes by its old name until then, as its lines do.
 */
export const requestRef = (kind: RequestKind, id: number, ref: string | null | undefined) => ref || legacyRef(kind, id);

/** "01a2…6d6e": a request number or another long reference by its head and tail, where a list has no room for it whole. */
export const shortId = (ref: string) => (ref.length > 12 ? `${ref.slice(0, 4)}…${ref.slice(-4)}` : ref);

/** The request an old name ("DP000123", "dp123") stands for, or null. */
export function readLegacyRef(text: string): { kind: RequestKind; id: number } | null {
  const m = /^(DP|WD|WH|RD)0*(\d{1,10})$/i.exec(text.trim());
  return m ? { kind: m[1].toUpperCase() as RequestKind, id: Number(m[2]) } : null;
}

/**
 * What a pasted reference can match: `forms`, the values a stored reference may equal (a UUID in both of
 * its forms; request numbers are UUIDs too); `refs`, what lines in the statement and Kickoff transfers may
 * be named; and `legacy`, the request an old name (DP000123) stands for, whose lines carry its number now.
 */
export function readReference(typed: string) {
  const query = typed.trim().slice(0, 80);
  const forms = uuidForms(query);
  const legacy = readLegacyRef(query);
  return { query, forms, refs: legacy ? [legacyRef(legacy.kind, legacy.id)] : forms, legacy };
}
