import { customFields, MAX_AMOUNT, type BetField, type BetLimitProblem } from "@/domain/bet-limits";
import type { Dict } from "./dictionaries";
import { fmt, formatNumber } from "./format";

export const bankName = (code: string | null | undefined, t: Pick<Dict, "ledger">) => (code ? (t.ledger.banks[code]?.name ?? code) : "-");
export const bankShort = (code: string | null | undefined, t: Pick<Dict, "ledger">) => (code ? (t.ledger.banks[code]?.short ?? code) : "-");

type GameTexts = Pick<Dict["admin"]["content"]["games"], "betLimitErrors" | "betFields">;

/** What is wrong with a bet limit staff entered (parseBetLimit), in their language: the form and the server say the same. */
export function betLimitProblemText(ga: GameTexts, productId: string, problem: { error: BetLimitProblem; field?: BetField }): string {
  const e = ga.betLimitErrors;
  const field = problem.field ? ga.betFields[problem.field] : "";
  switch (problem.error) {
    case "group":
      return e.group;
    case "missing":
      return fmt(e.missing, { field });
    case "amount":
      return fmt(e.amount, { field });
    case "minMax":
      return fmt(e.minMax, { field });
    case "range": {
      const rule = customFields(productId).find((r) => r.field === problem.field);
      return fmt(e.range, { field, min: formatNumber(rule?.min ?? 1), max: formatNumber(rule?.max ?? MAX_AMOUNT) });
    }
  }
}
