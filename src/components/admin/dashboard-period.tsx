import { LiveRefresh } from "@/components/admin/live-refresh";
import { PeriodFilter } from "@/components/admin/period-filter";
import type { DateRange } from "@/domain/periods";
import type { Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries";
import { formatPeriod } from "@/i18n/format";

/**
 * A dashboard's period: the preset and custom ranges, live updating, and the dates covered in words (to the
 * minute for a range that starts or ends within a day). `note`: what the page counts per whole day only, for
 * such a range.
 */
export function DashboardPeriod({ basePath, range, lang, t, note }: { basePath: string; range: DateRange; lang: Locale; t: Dict; note?: string | null }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* May shrink below its chips' width: on a phone the presets scroll sideways instead of widening the page. */}
        <div className="min-w-0 max-w-full">
          <PeriodFilter basePath={basePath} range={range} />
        </div>
        <LiveRefresh label={t.admin.dashboard.flow.live} />
      </div>
      <p className="text-sm text-ink-2">{formatPeriod(range, lang, t.admin.shell.period)}</p>
      {note && <p className="max-w-[80ch] text-sm text-ink-3">{note}</p>}
    </div>
  );
}
