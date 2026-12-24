import "server-only";
import { io } from "next/cache";
import { addFunnels, byResult, CHANNELS, EMPTY_FUNNEL, isChannel, type Channel, type Funnel } from "@/domain/campaigns";
import { resolveRange, wholeDaysOf, type DateRange } from "@/domain/periods";
import { q } from "@/server/db";
import { memberSiteUrl } from "@/server/member-site";
import { can } from "@/server/services/employee-auth";
import { requireEmployee } from "@/server/session";

export interface CampaignView {
  id: number;
  code: string;
  name: string;
  channel: Channel;
  note: string | null;
  createdAt: number;
  archivedAt: number | null;
  /** the link to put in the advert (the member site's address, or only its path when MEMBER_SITE_URL is unset) */
  link: string;
  /** clicks on the link in the period */
  clicks: number;
  /** what the members who signed up through it in the period came to */
  funnel: Funnel;
}

export interface ChannelView {
  channel: Channel;
  campaigns: number;
  clicks: number;
  funnel: Funnel;
}

export interface CampaignReport {
  range: DateRange;
  serverNow: number;
  /** false until migration 34 made the tables: the page says so instead of failing */
  ready: boolean;
  canManage: boolean;
  /** the member site's address, or null when MEMBER_SITE_URL is unset */
  site: string | null;
  campaigns: CampaignView[];
  channels: ChannelView[];
  /** members who signed up in the period without a campaign link, for comparison */
  organic: Funnel;
  /** everything the links brought in the period */
  totals: { clicks: number; funnel: Funnel };
}

type Cohort = { cid: number | null; signups: number | string; bound: number | string | null; first_dep: number | string | null; repeat_dep: number | string | null; deposited: number | string | null };

const funnelOf = (r: Cohort | undefined): Funnel =>
  r
    ? { signups: Number(r.signups), bound: Number(r.bound ?? 0), firstDeposit: Number(r.first_dep ?? 0), repeat: Number(r.repeat_dep ?? 0), deposited: Number(r.deposited ?? 0) }
    : EMPTY_FUNNEL;

/** errno 1146 (no table) or 1054 (no column): migration 34 has not run on this database yet. */
const unmigrated = (error: unknown) => [1146, 1054].includes((error as { errno?: number }).errno ?? 0);

/**
 * The campaigns page: every link with its clicks in the period, and what the members who signed up through it
 * in the period came to (sign-up, bank account, first deposit, repeat deposit, money deposited), per link and
 * per channel, beside the members who came without one. A cohort: the members are those who signed up in the
 * period, followed to today. For staff who run promotions or read reports; making and editing links needs
 * promotions.manage.
 */
export async function getCampaignReport(input: { period?: string; from?: string; to?: string }): Promise<CampaignReport> {
  const viewer = await requireEmployee();
  if (!can(viewer, "promotions.manage")) await requireEmployee("reports.view");
  await io();
  const now = Date.now();
  const range = resolveRange(input, now) ?? resolveRange({ period: "30d" }, now)!;
  const clickDays = wholeDaysOf(range);
  const site = memberSiteUrl();
  const base = { range, serverNow: now, canManage: can(viewer, "promotions.manage"), site };
  try {
    const [rows, clicks, cohorts] = await Promise.all([
      q<{ id: number; code: string; name: string; channel: string; note: string | null; created_at: number; archived_at: number | null }>(
        "SELECT id, code, name, channel, note, created_at, archived_at FROM campaigns ORDER BY id DESC",
      ),
      // Clicks are kept per day: a range that starts or ends within a day counts its whole days' clicks only.
      clickDays
        ? q<{ campaign_id: number; n: number | string }>(
            "SELECT campaign_id, SUM(clicks) AS n FROM campaign_days WHERE day_key >= ? AND day_key <= ? GROUP BY campaign_id",
            clickDays.from,
            clickDays.to,
          )
        : [],
      // Each member who signed up in the period, once, with their credited deposits counted and summed.
      q<Cohort>(
        `SELECT u.campaign_id AS cid,
           COUNT(*) AS signups,
           SUM(u.bank_account IS NOT NULL AND u.bank_account <> '') AS bound,
           SUM(u.first_deposit_at IS NOT NULL) AS first_dep,
           SUM(COALESCE(d.n, 0) >= 2) AS repeat_dep,
           COALESCE(SUM(d.total), 0) AS deposited
         FROM users u
         LEFT JOIN (
           SELECT x.user_id, COUNT(*) AS n, SUM(x.amount) AS total
           FROM deposits x JOIN users y ON y.id = x.user_id
           WHERE x.status = 'approved' AND y.role = 'member' AND y.created_at >= ? AND y.created_at < ?
           GROUP BY x.user_id
         ) d ON d.user_id = u.id
         WHERE u.role = 'member' AND u.created_at >= ? AND u.created_at < ?
         GROUP BY u.campaign_id`,
        range.startMs,
        range.endMs,
        range.startMs,
        range.endMs,
      ),
    ]);
    const clicksOf = new Map(clicks.map((c) => [Number(c.campaign_id), Number(c.n)]));
    const cohortOf = new Map(cohorts.map((c) => [c.cid === null ? null : Number(c.cid), c]));
    const campaigns = rows.map(
      (r): CampaignView => ({
        id: r.id,
        code: r.code,
        name: r.name,
        channel: isChannel(r.channel) ? r.channel : "other",
        note: r.note,
        createdAt: Number(r.created_at),
        archivedAt: r.archived_at === null ? null : Number(r.archived_at),
        link: `${site ?? "/"}c/${r.code}`,
        clicks: clicksOf.get(r.id) ?? 0,
        funnel: funnelOf(cohortOf.get(r.id)),
      }),
    );
    // Members tagged with a link that no longer exists count as having come without one.
    const known = new Set(rows.map((r) => r.id));
    const organic = cohorts.filter((c) => c.cid === null || !known.has(Number(c.cid))).reduce((sum, c) => addFunnels(sum, funnelOf(c)), EMPTY_FUNNEL);
    const channels = byResult(
      CHANNELS.map((channel): ChannelView => {
        const mine = campaigns.filter((c) => c.channel === channel);
        return { channel, campaigns: mine.length, clicks: mine.reduce((s, c) => s + c.clicks, 0), funnel: mine.reduce((s, c) => addFunnels(s, c.funnel), EMPTY_FUNNEL) };
      }).filter((c) => c.campaigns > 0),
    );
    const totals = { clicks: campaigns.reduce((s, c) => s + c.clicks, 0), funnel: campaigns.reduce((s, c) => addFunnels(s, c.funnel), EMPTY_FUNNEL) };
    return { ...base, ready: true, campaigns, channels, organic, totals };
  } catch (error) {
    if (!unmigrated(error)) throw error;
    return { ...base, ready: false, campaigns: [], channels: [], organic: EMPTY_FUNNEL, totals: { clicks: 0, funnel: EMPTY_FUNNEL } };
  }
}
