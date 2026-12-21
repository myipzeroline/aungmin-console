import "server-only";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { afterCommit, inTx } from "@/server/db";
import { revalidateToken } from "@/server/game-secret";

/** Public address of the member site (MEMBER_SITE_URL), with a trailing slash. Only http(s) values are used; unset gives null. */
export function memberSiteUrl(): string | null {
  const raw = process.env.MEMBER_SITE_URL?.trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** What the member site caches, by tag (its server/public.ts, lobby.ts and theme.ts). Its api/revalidate takes these. */
export type MemberTag = "settings" | "content" | "wins";

const queued = new Set<MemberTag>();
let timer: ReturnType<typeof setTimeout> | null = null;

/**
 * Tell the member site that what these tags cover has changed, through its /api/revalidate (Next.js on-demand
 * revalidation). Its next page then shows the change at once instead of after its cache time (about a
 * minute). Calls made together go out once. Inside a transaction they go after it commits, so the site never
 * re-reads the old rows. Never throws or waits: a site that cannot be reached catches up within that minute.
 */
export function refreshMemberSite(tags: readonly MemberTag[]) {
  if (tags.length === 0 || process.env.VITEST) return;
  if (inTx()) {
    afterCommit(() => refreshMemberSite(tags));
    return;
  }
  for (const tag of tags) queued.add(tag);
  timer ??= setTimeout(() => {
    timer = null;
    const batch = [...queued];
    queued.clear();
    void signal(batch);
  }, 150);
  // A script that changed something exits without waiting for this.
  timer.unref?.();
}

/**
 * The member site runs as several processes (pm2 cluster, 2 in its ecosystem.config.cjs), each with its own
 * cache, and new connections go to them in turn. So the signal goes out a few times, each on a new connection
 * (no keep-alive), to reach every process.
 */
const ROUNDS = 3;

async function signal(tags: MemberTag[]) {
  const base = memberSiteUrl();
  const token = revalidateToken();
  if (!base || !token) return;
  const url = new URL("api/revalidate", base);
  const body = JSON.stringify({ tags });
  for (let round = 0; round < ROUNDS; round++) {
    const status = await post(url, token, body);
    if (status !== 200) {
      // Unreachable, or a member site without the route yet: said once, not retried.
      console.error(`[member-site] revalidate ${tags.join(",")}: ${status === 0 ? "unreachable" : `HTTP ${status}`}`);
      return;
    }
  }
}

/** One POST on a connection of its own; its HTTP status, 0 when it could not be sent. */
function post(url: URL, token: string, body: string): Promise<number> {
  return new Promise((resolve) => {
    const send = url.protocol === "https:" ? httpsRequest : httpRequest;
    const req = send(
      url,
      {
        method: "POST",
        agent: false,
        timeout: 3000,
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "content-length": Buffer.byteLength(body) },
      },
      (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      },
    );
    req.on("timeout", () => req.destroy());
    req.on("error", () => resolve(0));
    req.end(body);
  });
}
