import "server-only";
import { getAgent, PRODUCT_NAME, transferReady, type TransferProduct } from "@/server/transfer-api";

/**
 * The credit of the Pussy888 and 918Kiss agents (what members' moves in come out of), read live from the
 * games for the dashboards, the Pussy888 / 918Kiss page and the low-credit alerts. A screen never waits
 * long on a game: a reading of the last minutes is shown at once while a new one is asked, and with none,
 * the screen waits AGENT_WAIT_MS at most and says the credit could not be read (the reading lands for the
 * next look). Looks at the same time share one question to the game. A game that does not answer is "not
 * ok" (the error stays in the server log: it can name the agent account).
 */

export type AgentState = { ok: true; balance: number; credits: number } | { ok: false };

/** How long a screen waits for a game with no reading yet (the game's own timeout is 15 seconds). */
export const AGENT_WAIT_MS = 2_500;
/** A reading up to this old is shown while a new one is asked; an older one is not shown at all. */
export const AGENT_STALE_MS = 10 * 60_000;

/**
 * An agent-credit reader over `read` (the game's answer, never throwing): `credit(product, maxAgeMs, now)`
 * gives a reading no older than `maxAgeMs` when there is one, an older one (up to AGENT_STALE_MS) at once
 * while asking again, or the game's answer within AGENT_WAIT_MS; null while the product is not set up.
 */
export function agentReader(read: (product: TransferProduct) => Promise<AgentState>, ready: (product: TransferProduct) => boolean = transferReady) {
  const kept = new Map<TransferProduct, { at: number; value: AgentState }>();
  const asking = new Map<TransferProduct, Promise<AgentState>>();

  const ask = (product: TransferProduct): Promise<AgentState> => {
    const running = asking.get(product);
    if (running) return running;
    const answer = read(product)
      .catch((): AgentState => ({ ok: false }))
      .then((value) => {
        kept.set(product, { at: Date.now(), value });
        asking.delete(product);
        return value;
      });
    asking.set(product, answer);
    return answer;
  };

  return async function credit(product: TransferProduct, maxAgeMs = 20_000, now = Date.now()): Promise<AgentState | null> {
    if (!ready(product)) return null;
    const hit = kept.get(product);
    if (hit && now - hit.at < maxAgeMs) return hit.value;
    const answer = ask(product);
    if (hit && now - hit.at < AGENT_STALE_MS) return hit.value;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<AgentState>((resolve) => {
      timer = setTimeout(() => resolve({ ok: false }), AGENT_WAIT_MS);
    });
    try {
      return await Promise.race([answer, late]);
    } finally {
      clearTimeout(timer);
    }
  };
}

/** The agents' credit as the screens and the alerts read it. */
export const agentCredit = agentReader((product) =>
  getAgent(product).then(
    (a): AgentState => ({ ok: true, balance: a.balance, credits: a.credits }),
    (error: unknown): AgentState => (
      console.error(`[transfer] ${PRODUCT_NAME[product]} agent:`, error instanceof Error ? error.message : error),
      { ok: false }
    ),
  ),
);
