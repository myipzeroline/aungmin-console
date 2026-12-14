import "server-only";
import { randomInt } from "node:crypto";
import { q1, run, withLock } from "@/server/db";
import { newGamePassword, openPassword, sealPassword } from "@/server/game-secret";
import { isKickoffError, isTakenError, kickoffConfig, playerInfo, registerPlayer, type NewPlayer, type PlayerLogin } from "@/server/kickoff";

/**
 * Each member has one Kickoff player, made the first time it is needed (signing up or in on the member
 * site, opening a game, or staff from the member page). The name is the agent's and ten digits; the
 * password is made here and kept encrypted. Members never see either: the member site signs in to
 * Kickoff's lobby with them to open games.
 *
 * Shared with the member site (../vittc-app/src/server/game-accounts.ts): no back-office imports.
 */

export interface GameAccountRow {
  user_id: number;
  username: string;
  password_enc: string | null;
  status: "active" | "disabled";
  created_at: number;
  updated_at: number;
}

export async function gameAccountOf(userId: number): Promise<GameAccountRow | null> {
  return (await q1<GameAccountRow>("SELECT * FROM game_accounts WHERE user_id = ?", userId)) ?? null;
}

/** A new player name: the agent's name and ten digits starting with 5 (no Thai phone number starts so). */
export function newPlayerName(agent: string): string {
  let digits = "5";
  while (digits.length < 10) digits += String(randomInt(10));
  return `${agent}${digits}`;
}

type Member = { id: number; phone: string | null; name: string | null; bank_account: string | null; bank_name: string | null };

/** What Kickoff's registration needs about the member. Kickoff refuses empty fields, so gaps get placeholders. */
export function registrationOf(u: Member): Omit<NewPlayer, "username" | "password"> {
  const name = (u.name ?? "").trim().replace(/\s+/g, " ");
  const [first, ...rest] = name ? name.split(" ") : [];
  const phone = (u.phone ?? "").replace(/\D/g, "");
  const accNo = (u.bank_account ?? "").replace(/\D/g, "");
  const holder = (u.bank_name ?? "").trim();
  return {
    firstName: first || "Member",
    lastName: rest.join(" ") || String(u.id),
    tel: /^\d{10}$/.test(phone) ? phone : "",
    accNo: accNo || "0000000000",
    accName: holder || name || `Member ${u.id}`,
  };
}

export type EnsureResult = { ok: true; account: GameAccountRow; created: boolean } | { ok: false; error: "member" | "api" | "busy"; message?: string };

/**
 * The member's Kickoff player, registered when there is none yet. One member at a time (a named lock),
 * so two requests never make two players. The row is written first and removed again when Kickoff
 * refuses; when Kickoff's answer is lost the row stays only if the player turns out to exist.
 */
export async function ensureGameAccount(userId: number, now = Date.now()): Promise<EnsureResult> {
  const existing = await gameAccountOf(userId);
  if (existing) return { ok: true, account: existing, created: false };
  const cfg = kickoffConfig();
  if (!cfg) return { ok: false, error: "api", message: "Kickoff is not configured" };
  const member = await q1<Member & { role: string; status: string }>("SELECT id, phone, name, role, status, bank_account, bank_name FROM users WHERE id = ?", userId);
  if (!member || member.role !== "member" || member.status === "closed") return { ok: false, error: "member" };
  const r = await withLock(
    `vittc:game-account:${userId}`,
    async (): Promise<EnsureResult> => {
      const again = await gameAccountOf(userId);
      if (again) return { ok: true, account: again, created: false };
      let lastError = "";
      for (let attempt = 0; attempt < 3; attempt++) {
        const username = newPlayerName(cfg.agent);
        const password = newGamePassword();
        const inserted = await run(
          "INSERT IGNORE INTO game_accounts (user_id, username, password_enc, status, created_at, updated_at) VALUES (?, ?, ?, 'active', ?, ?)",
          userId,
          username,
          sealPassword(userId, password),
          now,
          now,
        );
        if (inserted.changes === 0) {
          // Taken locally (another member has this name) or this member got one meanwhile.
          const mine = await gameAccountOf(userId);
          if (mine) return { ok: true, account: mine, created: false };
          continue;
        }
        try {
          await registerPlayer({ username, password, ...registrationOf(member) });
          return { ok: true, account: (await gameAccountOf(userId))!, created: true };
        } catch (error) {
          lastError = error instanceof Error ? error.message : String(error);
          if (isKickoffError(error) && ["timeout", "network", "http", "parse"].includes(error.kind)) {
            // No clear answer: Kickoff may have made the player after all.
            const there = await playerInfo(username).catch(() => undefined);
            if (there) return { ok: true, account: (await gameAccountOf(userId))!, created: true };
            if (there === undefined) return { ok: false, error: "api", message: lastError }; // cannot tell yet: repairGameAccount finishes it
          }
          await run("DELETE FROM game_accounts WHERE user_id = ? AND username = ?", userId, username);
          if (isTakenError(error)) continue;
          return { ok: false, error: "api", message: lastError };
        }
      }
      return { ok: false, error: "api", message: lastError || "no free username" };
    },
    10,
  );
  return r.ran ? r.value : { ok: false, error: "busy" };
}

/**
 * Make sure Kickoff has the player this site recorded (after an answer that never came, or a crash
 * between writing the row and registering). Returns whether the player exists there now.
 */
export async function repairGameAccount(userId: number): Promise<boolean> {
  const account = await gameAccountOf(userId);
  if (!account) return false;
  if (await playerInfo(account.username)) return true;
  const member = await q1<Member>("SELECT id, phone, name, bank_account, bank_name FROM users WHERE id = ?", userId);
  const password = openPassword(userId, account.password_enc) ?? newGamePassword();
  await registerPlayer({ username: account.username, password, ...registrationOf(member ?? { id: userId, phone: null, name: null, bank_account: null, bank_name: null }) });
  if (!openPassword(userId, account.password_enc)) {
    await run("UPDATE game_accounts SET password_enc = ?, updated_at = ? WHERE user_id = ?", sealPassword(userId, password), Date.now(), userId);
  }
  return true;
}

/** The Kickoff password, or null when it cannot be read (GAME_SECRET_KEY missing or changed). */
export async function gamePasswordOf(userId: number): Promise<string | null> {
  const account = await gameAccountOf(userId);
  return account ? openPassword(userId, account.password_enc) : null;
}

/** What the member site signs in to Kickoff's lobby with; null without a usable account. */
export async function gameLoginOf(userId: number): Promise<PlayerLogin | null> {
  const account = await gameAccountOf(userId);
  if (!account || account.status !== "active") return null;
  const password = openPassword(userId, account.password_enc);
  return password ? { username: account.username, password } : null;
}
