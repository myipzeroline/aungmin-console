import "server-only";
import { getAgent, PRODUCT_NAME, transferReady, type TransferProduct } from "@/server/transfer-api";

/**
 * The credit of the Pussy888 and 918Kiss agents (what members' moves in come out of), read live from the
 * games. Kept a few seconds per product, so the dashboards of several staff, refreshing on their own, do
 * not each ask the games. A game that does not answer is "not ok" (the error stays in the server log: it
 * can name the agent account).
 */

export type AgentState = { ok: true; balance: number; credits: number } | { ok: false };

const kept = new Map<TransferProduct, { at: number; value: AgentState }>();

/** The agent's credit no older than `maxAgeMs`; null while the product is not set up on this server. */
export async function agentCredit(product: TransferProduct, maxAgeMs = 20_000, now = Date.now()): Promise<AgentState | null> {
  if (!transferReady(product)) return null;
  const hit = kept.get(product);
  if (hit && now - hit.at < maxAgeMs) return hit.value;
  const value = await getAgent(product).then(
    (a): AgentState => ({ ok: true, balance: a.balance, credits: a.credits }),
    (error: unknown): AgentState => (
      console.error(`[transfer] ${PRODUCT_NAME[product]} agent:`, error instanceof Error ? error.message : error),
      { ok: false }
    ),
  );
  kept.set(product, { at: Date.now(), value });
  return value;
}
