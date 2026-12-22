/**
 * Campaign links: one per advert, so the back office can follow what each brings, from the click to the
 * second deposit. A link is the member site's /c/CODE (its app/c/[code]): it counts the click per day,
 * remembers the campaign for 30 days (the last link followed counts) and opens the sign-up, and a member
 * who signs up then is tagged with it (users.campaign_id).
 */
export const CHANNELS = ["facebook", "tiktok", "line", "google", "youtube", "telegram", "instagram", "influencer", "other"] as const;
export type Channel = (typeof CHANNELS)[number];
export const isChannel = (v: unknown): v is Channel => (CHANNELS as readonly unknown[]).includes(v);

/** Each channel's prefix, for a suggested code. */
const PREFIX: Record<Channel, string> = {
  facebook: "FB",
  tiktok: "TT",
  line: "LINE",
  google: "GG",
  youtube: "YT",
  telegram: "TG",
  instagram: "IG",
  influencer: "INF",
  other: "AD",
};

/**
 * A link's code: 2 to 24 capital letters and digits, with dashes inside. Links are case-blind: the member
 * site reads /c/fb-dec as FB-DEC. The member site checks the same pattern (its app/c/[code]/route.ts).
 */
export const CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{0,22}[A-Z0-9]$/;

export function cleanCode(v: unknown): string | null {
  const s = String(v ?? "")
    .trim()
    .toUpperCase();
  return CODE_PATTERN.test(s) ? s : null;
}

/** Letters that cannot be mistaken for one another when read out (no I, O, 0 or 1). */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** A code to start from: the channel's prefix and four characters, like FB-7K2Q. */
export function suggestCode(channel: Channel, random: () => number = Math.random): string {
  let tail = "";
  for (let i = 0; i < 4; i++) tail += ALPHABET[Math.floor(random() * ALPHABET.length)];
  return `${PREFIX[channel]}-${tail}`;
}

export const NAME_MAX = 80;
export const NOTE_MAX = 200;

export type CampaignInput = { name: string; channel: Channel; code: string; note: string | null };
export type CampaignField = "name" | "channel" | "code" | "note";

/** What staff typed, as a campaign, or the first field that is wrong. */
export function readCampaign(raw: unknown): { ok: true; value: CampaignInput } | { ok: false; field: CampaignField } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const name = String(r.name ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!name || name.length > NAME_MAX) return { ok: false, field: "name" };
  if (!isChannel(r.channel)) return { ok: false, field: "channel" };
  const code = cleanCode(r.code);
  if (!code) return { ok: false, field: "code" };
  const note = String(r.note ?? "").trim();
  if (note.length > NOTE_MAX) return { ok: false, field: "note" };
  return { ok: true, value: { name, channel: r.channel, code, note: note || null } };
}

/** What the members who signed up in a period came to: the funnel's stages in order, and the money after. */
export interface Funnel {
  signups: number;
  /** of them, with a bank account */
  bound: number;
  /** of them, with a first deposit credited */
  firstDeposit: number;
  /** of them, with two credited deposits or more */
  repeat: number;
  /** all their credited deposits, in satang */
  deposited: number;
}

/** The funnel's stages, in order: each is a part of the one before. */
export const STAGES = ["signups", "bound", "firstDeposit", "repeat"] as const satisfies readonly (keyof Funnel)[];
export type Stage = (typeof STAGES)[number];

export const EMPTY_FUNNEL: Funnel = { signups: 0, bound: 0, firstDeposit: 0, repeat: 0, deposited: 0 };

export const addFunnels = (a: Funnel, b: Funnel): Funnel => ({
  signups: a.signups + b.signups,
  bound: a.bound + b.bound,
  firstDeposit: a.firstDeposit + b.firstDeposit,
  repeat: a.repeat + b.repeat,
  deposited: a.deposited + b.deposited,
});

/** A stage as a share of the sign-ups (0 to 1), or null when nobody signed up. */
export const shareOf = (part: number, signups: number): number | null => (signups > 0 ? part / signups : null);

/** Rows in order of what they brought: first deposits, then repeat deposits, then sign-ups. */
export function byResult<T extends { funnel: Funnel }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => b.funnel.firstDeposit - a.funnel.firstDeposit || b.funnel.repeat - a.funnel.repeat || b.funnel.signups - a.funnel.signups);
}
