"use client";

import { CalendarClock, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/primitives";
import { addDays, DAY, dayKey, MINUTE, minuteKey, parseMinuteKey } from "@/core/rules/time";
import { LOG_MAX_DAYS, logPeriod } from "@/domain/transfer-audit";
import { fmt } from "@/i18n/format";
import { cn } from "@/lib/cn";

/*
 * What the check windows on a member's page share (Pussy888 / 918Kiss in transfer-audit.tsx, the AMB games in
 * game-play-check.tsx): the period staff pick, a body that waits for its reading, and the page turner.
 */

export const PRESETS = ["today", "yesterday", "d7", "d30"] as const;
export type PresetId = (typeof PRESETS)[number];
export type Preset = PresetId | "custom";
/** A period's first and last minute, Bangkok "YYYY-MM-DDTHH:MM" (the last counted in full). */
export type Span = { from: string; to: string };
export type Load<T> = { state: "loading" } | { state: "error"; error: string } | { state: "ready"; data: T };

/** A preset's days, from the first minute of the first to the last minute of the last. */
export function presetSpan(p: PresetId, today: string): Span {
  const first = p === "yesterday" ? addDays(today, -1) : p === "d7" ? addDays(today, -6) : p === "d30" ? addDays(today, -29) : today;
  const last = p === "yesterday" ? addDays(today, -1) : today;
  return { from: `${first}T00:00`, to: `${last}T23:59` };
}

/** Today in Bangkok. The clock is read when staff click, never while a window renders. */
export const todayKey = () => dayKey(Date.now());
/** The two ends make a period the check takes (the server holds the same rule). */
export const checkable = (s: Span) => logPeriod(s.from, s.to, Date.now()) !== null;

/** The presets and the two ends of a period, to the minute; the fields keep it in order, within LOG_MAX_DAYS days and not past today. */
export function PeriodPicker({
  preset,
  span,
  today,
  labels,
  onPreset,
  onSpan,
}: {
  preset: Preset;
  span: Span;
  today: string;
  labels: { presets: Record<PresetId, string>; from: string; to: string };
  onPreset: (p: PresetId) => void;
  onSpan: (s: Span) => void;
}) {
  // From the first minute to the last: LOG_MAX_DAYS days less the last minute, which counts in full.
  const longest = LOG_MAX_DAYS * DAY - MINUTE;
  const lastToday = `${today}T23:59`;
  const start = parseMinuteKey(span.from);
  const end = parseMinuteKey(span.to);
  const fromMin = minuteKey((end ?? parseMinuteKey(lastToday)!) - longest);
  const fromMax = span.to && span.to < lastToday ? span.to : lastToday;
  const toMax = start !== null && minuteKey(start + longest) < lastToday ? minuteKey(start + longest) : lastToday;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="no-scrollbar -mx-1 flex max-w-full gap-1 overflow-x-auto px-1">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={preset === p}
            onClick={() => onPreset(p)}
            className={cn(
              "inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors",
              preset === p ? "bg-ink text-white" : "border border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink",
            )}
          >
            {labels.presets[p]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <CalendarClock className="size-4 text-ink-3" aria-hidden="true" />
        <input
          type="datetime-local"
          aria-label={labels.from}
          value={span.from}
          min={fromMin}
          max={fromMax}
          onChange={(e) => onSpan({ from: e.target.value, to: span.to })}
          className="tnum h-9 rounded-control border border-line-strong bg-surface px-2 text-sm"
        />
        <span className="text-sm text-ink-3" aria-hidden="true">
          –
        </span>
        <input
          type="datetime-local"
          aria-label={labels.to}
          value={span.to}
          min={span.from || undefined}
          max={toMax}
          onChange={(e) => onSpan({ from: span.from, to: e.target.value })}
          className="tnum h-9 rounded-control border border-line-strong bg-surface px-2 text-sm"
        />
      </div>
    </div>
  );
}

/** A window's body: a placeholder while its reading comes, the refusal with a way to ask again, or the data. */
export function Loaded<T>({ load, retry, retryLabel, children }: { load: Load<T>; retry: () => void; retryLabel: string; children: (data: T) => ReactNode }) {
  if (load.state === "loading")
    return (
      <div className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[4.5rem]" />
          ))}
        </div>
        <Skeleton className="h-56" />
      </div>
    );
  if (load.state === "error")
    return (
      <div className="flex flex-col items-start gap-3 rounded-card bg-danger-soft px-4 py-3 text-sm text-danger">
        <p>{load.error}</p>
        <Button size="sm" variant="secondary" onClick={retry}>
          <RefreshCw className="size-4" aria-hidden="true" />
          {retryLabel}
        </Button>
      </div>
    );
  return <>{children(load.data)}</>;
}

/** Previous and next, with "page x of y"; nothing when there is one page. */
export function PageTurn({
  page,
  pages,
  onTurn,
  labels,
}: {
  page: number;
  pages: number;
  onTurn: (page: number) => void;
  labels: { prev: string; next: string; page: string };
}) {
  if (pages <= 1) return null;
  const where = fmt(labels.page, { page, pages });
  return (
    <nav className="flex items-center justify-end gap-2" aria-label={where}>
      <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onTurn(page - 1)}>
        <ChevronLeft className="size-4" aria-hidden="true" />
        {labels.prev}
      </Button>
      <span className="tnum text-sm text-ink-2">{where}</span>
      <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onTurn(page + 1)}>
        {labels.next}
        <ChevronRight className="size-4" aria-hidden="true" />
      </Button>
    </nav>
  );
}
