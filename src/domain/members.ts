/**
 * Closing a member account ("delete" in the back office) keeps every transaction; it is only allowed
 * when nothing is left that the member or the house would still owe, stakes still in play in a game
 * included (AMB seamless: a game may still settle them and pay into the balance).
 */
export interface CloseState {
  balance: number;
  cashback: number;
  affiliate: number;
  /** game bets taken from the balance and not settled, refunded or voided yet */
  openBets: number;
  /** deposits awaiting transfer or review */
  openDeposits: number;
  pendingWithdrawals: number;
}

export type CloseBlocker = "balance" | "cashback" | "affiliate" | "bets" | "deposits" | "withdrawals";

export function closeBlockers(s: CloseState): CloseBlocker[] {
  const out: CloseBlocker[] = [];
  if (s.balance !== 0) out.push("balance");
  if (s.cashback !== 0) out.push("cashback");
  if (s.affiliate !== 0) out.push("affiliate");
  if (s.openBets > 0) out.push("bets");
  if (s.openDeposits > 0) out.push("deposits");
  if (s.pendingWithdrawals > 0) out.push("withdrawals");
  return out;
}
