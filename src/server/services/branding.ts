import "server-only";
import { BRAND } from "@/config/brand";
import { adminBrandName, cleanBranding, type Branding } from "@/domain/branding";
import type { Locale } from "@/i18n/config";
import { json, q1, run, tx } from "@/server/db";
import { refreshMemberSite } from "@/server/member-site";

const SELECT = "SELECT `value` FROM settings WHERE `key` = 'branding'";
const parse = (row: { value: string } | undefined) => cleanBranding(json.parse<unknown>(row?.value, {}));

/** The stored branding, read now. Pages shown to visitors use the cached `getBranding()`. */
export async function readBranding(): Promise<Branding> {
  return parse(await q1<{ value: string }>(SELECT));
}

/** The name staff set on the branding page (the back office's own, else the site's), for messages that leave the screens. */
export async function staffBrandName(lang: Locale): Promise<string> {
  return adminBrandName(await readBranding(), lang) ?? BRAND.name;
}

/**
 * Change some fields. The row is locked, so saving text and saving an image never undo each other. The member
 * site, which shows the name and pictures from its cached settings, is told at once.
 */
export async function updateBranding(patch: Partial<Branding>, now = Date.now()): Promise<{ before: Branding; after: Branding }> {
  const result = await tx(async () => {
    await run("INSERT IGNORE INTO settings (`key`, `value`, updated_at) VALUES ('branding', '{}', ?)", now);
    const before = parse(await q1<{ value: string }>(`${SELECT} FOR UPDATE`));
    const after = cleanBranding({ ...before, ...patch });
    await run("UPDATE settings SET `value` = ?, updated_at = ? WHERE `key` = 'branding'", json.str(after), now);
    return { before, after };
  });
  refreshMemberSite(["settings"]);
  return result;
}
