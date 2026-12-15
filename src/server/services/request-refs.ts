import "server-only";
import { legacyRef, readLegacyRef, REQUEST_KINDS, type RequestKind } from "@/domain/reference";
import { dashedUuid, uuidv7 } from "@/domain/uuid";
import { q, q1, run, tx } from "@/server/db";

/**
 * Request numbers (migration 27): every deposit, withdrawal, wheel spin and reward redemption carries a
 * UUIDv7 in `ref`, given when the row is made (here, and on the member site), and every line written for
 * it (the statement, Kickoff transfers, bank and point moves) is named by it. Rows the code from before
 * wrote have none; they are numbered here, and the lines written under their old names (DP000123) renamed.
 */

const TABLE: Record<RequestKind, string> = { DP: "deposits", WD: "withdrawals", WH: "wheel_spins", RD: "member_redemptions" };
/** Where a request's number (or its old name) is written besides its own row. Each has an index on ref. */
const MOVES = ["transactions", "game_transfers", "bank_account_moves", "point_moves"] as const;

/**
 * A request's number, given now if it has none, with every line still under its old name renamed to it.
 * Runs in the caller's transaction (or one of its own), under a lock on the request's row; null when there
 * is no such request.
 */
export async function numberRequest(kind: RequestKind, id: number): Promise<string | null> {
  return tx(async () => {
    const row = await q1<{ ref: string | null; created_at: number; gateway_ref?: string | null }>(
      `SELECT ref, created_at${kind === "DP" ? ", gateway_ref" : ""} FROM ${TABLE[kind]} WHERE id = ? FOR UPDATE`,
      id,
    );
    if (!row) return null;
    let ref = row.ref;
    if (!ref) {
      // A gateway deposit keeps the reference the gateway knows it by; anything else gets one from its own time.
      ref = (row.gateway_ref ? dashedUuid(row.gateway_ref) : null) ?? uuidv7(Number(row.created_at));
      await run(`UPDATE ${TABLE[kind]} SET ref = ? WHERE id = ?`, ref, id);
    }
    const old = legacyRef(kind, id);
    for (const table of MOVES) await run(`UPDATE ${table} SET ref = ? WHERE ref = ?`, ref, old);
    return ref;
  });
}

/**
 * Number every request that has none, then rename lines still under an old name whose request has a
 * number (the code from before may run beside this one while a deploy is under way, and wrote them).
 * At startup; each request in a transaction of its own. Returns how many requests it touched.
 */
export async function numberRequests(log: (line: string) => void = () => {}): Promise<number> {
  let touched = 0;
  for (const kind of REQUEST_KINDS) {
    for (let after = 0; ; ) {
      const rows = await q<{ id: number }>(`SELECT id FROM ${TABLE[kind]} WHERE ref IS NULL AND id > ? ORDER BY id LIMIT 500`, after);
      if (rows.length === 0) break;
      for (const r of rows) {
        after = Number(r.id);
        if (await numberRequest(kind, after)) touched++;
      }
    }
  }
  for (const table of MOVES) {
    for (const kind of REQUEST_KINDS) {
      // One pass: a name whose request is gone stays as it is.
      const names = await q<{ ref: string }>(`SELECT DISTINCT ref FROM ${table} WHERE ref LIKE ?`, `${kind}%`);
      for (const { ref } of names) {
        const old = readLegacyRef(ref);
        if (old?.kind === kind && legacyRef(kind, old.id) === ref.toUpperCase() && (await numberRequest(kind, old.id))) touched++;
      }
    }
  }
  if (touched > 0) log(`[db] request numbers: ${touched} request(s) numbered or their lines renamed`);
  return touched;
}
