/**
 * The member site's game lobby over Kickoff's providers: seven category tabs, the category a provider
 * falls in, and the search key games are found by. Pure.
 *
 * A copy of the member site's src/lib/kickoff-lobby.ts (../vittc-app): change both together.
 */

/** The tabs, in the order members see them: สล็อต คาสิโน กีฬา หวย การ์ด โป๊กเกอร์ ยิงปลา. */
export const CATEGORIES = ["slot", "casino", "sport", "lotto", "card", "poker", "fishing"] as const;
export type Category = (typeof CATEGORIES)[number];
export const isCategory = (v: unknown): v is Category => (CATEGORIES as readonly unknown[]).includes(v);

/** Kickoff's gameTypeCode: 0 slot, 1 casino, 3 "fishing or table_game", 4 sport, 5 lotto. */
const BY_TYPE: Record<number, Category> = { 0: "slot", 1: "casino", 3: "fishing", 4: "sport", 5: "lotto" };

/** Providers Kickoff files elsewhere that belong in the card and poker tabs (by lobbyId). */
const BY_PROVIDER: Record<number, Category> = {
  25: "card", // KingMaker: Thai card and table games
  52: "card", // POKDENG-KM
  53: "poker", // King Poker
  107: "poker", // MPoker
};

/** Where Kickoff's own data puts a provider; null for a type this lobby has no tab for. */
export function defaultCategory(p: { lobbyId: number; typeCode: number | null }): Category | null {
  return BY_PROVIDER[p.lobbyId] ?? (p.typeCode === null ? null : (BY_TYPE[p.typeCode] ?? null));
}

/** The tab a provider shows in: staff's choice when it is one, else Kickoff's. */
export function categoryOf(p: { lobbyId: number; typeCode: number | null; category: string | null }): Category | null {
  return isCategory(p.category) ? p.category : defaultCategory(p);
}

/** Lower-case letters (Thai with its vowel and tone marks) and digits only: "Sugar Rush X™" → "sugarrushx". */
export const searchKey = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
