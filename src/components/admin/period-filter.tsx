import { getI18n } from "@/i18n/rsc";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { RangeFields } from "@/components/admin/range-fields";
import { PERIODS, rangeInputs, type DateRange } from "@/domain/periods";
import { cn } from "@/lib/cn";

/**
 * The one filter row above a dashboard, report or list: preset ranges first, then a custom range to the
 * minute, its fields showing the range in view (a preset's first and last minute). Plain links and a GET
 * form, so it works before any JavaScript loads.
 */
export async function PeriodFilter({ basePath, range, extra = {} }: { basePath: string; range: DateRange; extra?: Record<string, string | undefined> }) {
  const p_ = (await getI18n()).t.admin.shell.period;
  const keep = Object.entries(extra).filter((e): e is [string, string] => !!e[1]);
  const href = (params: Record<string, string>) => `${basePath}?${new URLSearchParams([...keep, ...Object.entries(params)]).toString()}`;
  const ends = rangeInputs(range);
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      <nav aria-label={p_.label} className="no-scrollbar -mx-1 flex max-w-full gap-1 overflow-x-auto px-1">
        {PERIODS.map((p) => {
          const on = range.period === p.id;
          return (
            <Link
              key={p.id}
              href={href({ period: p.id })}
              aria-current={on ? "true" : undefined}
              className={cn(
                "inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors",
                on ? "bg-ink text-white" : "border border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink",
              )}
            >
              {p_.presets[p.id]}
            </Link>
          );
        })}
      </nav>
      <form method="get" action={basePath} className="flex flex-wrap items-center gap-2">
        {keep.map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <CalendarClock className="size-4 text-ink-3" aria-hidden="true" />
        <RangeFields
          key={`${ends.from}|${ends.to}`}
          from={ends.from}
          to={ends.to}
          labels={p_}
          className="tnum h-9 rounded-control border border-line-strong bg-surface px-2 text-sm"
        />
        <button type="submit" className={cn("inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium", range.period === "custom" ? "bg-ink text-white" : "bg-panel text-ink hover:bg-line")}>
          {p_.apply}
        </button>
      </form>
    </div>
  );
}
