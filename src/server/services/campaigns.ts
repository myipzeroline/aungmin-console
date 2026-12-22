import "server-only";
import type { CampaignInput, Channel } from "@/domain/campaigns";
import { q1, run } from "@/server/db";
import { audit, changes } from "@/server/services/audit";

/*
 * Campaign links (domain/campaigns): staff make one per advert. The code is fixed once the link exists, so
 * an advert already running never breaks; the name, channel and note can change. A link put away (archived)
 * stops counting clicks and tagging sign-ups on the member site; the members it brought keep their tag.
 */

export type CampaignError = "codeTaken" | "notFound";
type Result = { ok: true; id: number } | { ok: false; error: CampaignError };

type Row = { id: number; code: string; name: string; channel: Channel; note: string | null; archived_at: number | null };

export async function createCampaign(input: CampaignInput, actorId: number, now: number, ip: string | null): Promise<Result> {
  if (await q1("SELECT 1 FROM campaigns WHERE code = ?", input.code)) return { ok: false, error: "codeTaken" };
  try {
    const id = (
      await run("INSERT INTO campaigns (code, name, channel, note, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?)", input.code, input.name, input.channel, input.note, now, actorId)
    ).lastId;
    await audit(actorId, "campaign.create", `campaign:${id}`, input, now, ip);
    return { ok: true, id };
  } catch (error) {
    if ((error as { errno?: number }).errno === 1062) return { ok: false, error: "codeTaken" };
    throw error;
  }
}

/** A link's name, channel and note (its code stays as it was made). */
export async function updateCampaign(id: number, input: Omit<CampaignInput, "code">, actorId: number, now: number, ip: string | null): Promise<Result> {
  const before = await q1<Row>("SELECT id, code, name, channel, note, archived_at FROM campaigns WHERE id = ?", id);
  if (!before) return { ok: false, error: "notFound" };
  await run("UPDATE campaigns SET name = ?, channel = ?, note = ? WHERE id = ?", input.name, input.channel, input.note, id);
  const diff = changes({ name: before.name, channel: before.channel, note: before.note }, input);
  if (Object.keys(diff.after).length > 0) await audit(actorId, "campaign.edit", `campaign:${id}`, diff, now, ip);
  return { ok: true, id };
}

/** Put a link away (it stops counting and tagging) or bring it back. */
export async function archiveCampaign(id: number, archived: boolean, actorId: number, now: number, ip: string | null): Promise<Result> {
  const before = await q1<Row>("SELECT id, code, name, channel, note, archived_at FROM campaigns WHERE id = ?", id);
  if (!before) return { ok: false, error: "notFound" };
  if ((before.archived_at !== null) === archived) return { ok: true, id };
  await run("UPDATE campaigns SET archived_at = ? WHERE id = ?", archived ? now : null, id);
  await audit(actorId, archived ? "campaign.archive" : "campaign.restore", `campaign:${id}`, { code: before.code, name: before.name }, now, ip);
  return { ok: true, id };
}
