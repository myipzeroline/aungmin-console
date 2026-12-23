"use client";

import { AlertTriangle, CalendarRange, CheckCircle2, ChevronLeft, ChevronRight, RefreshCw, ScanSearch } from "lucide-react";
import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { Figure, Table, Td, Th } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Badge, Money, Skeleton, type BadgeTone } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { addDays, dayKey } from "@/core/rules/time";
import { money } from "@/domain/confirm";
import { LOG_MAX_DAYS, logPeriod, type CheckedLine, type SiteMove } from "@/domain/transfer-audit";
import type { TransferGameId } from "@/domain/transfer-games";
import { useI18n } from "@/i18n/client";
import { fmt, formatStamp } from "@/i18n/format";
import { cn } from "@/lib/cn";
import { transferCreditAction, transferRoundsAction } from "@/server/actions/admin";
import type { CreditCheck, RoundsPage } from "@/server/services/transfer-logs";

/*
 * The check window on a member's Pussy888 / 918Kiss card: what the game itself recorded, read live each
 * time. "Play" is every round (a page at a time) with the period's bets and wins; "credit in and out" is
 * every move of credit on the account, matched with the website's own moves and flagged where they differ
 * (domain/transfer-audit.ts). Every read starts from a click, so the window holds its own state.
 */

const PRESETS = ["today", "yesterday", "d7", "d30"] as const;
type Preset = (typeof PRESETS)[number] | "custom";
type Days = { from: string; to: string };
type Tab = "rounds" | "credit";
type Load<T> = { state: "loading" } | { state: "error"; error: string } | { state: "ready"; data: T };

function presetDays(p: (typeof PRESETS)[number], today: string): Days {
  if (p === "yesterday") return { from: addDays(today, -1), to: addDays(today, -1) };
  if (p === "d7") return { from: addDays(today, -6), to: today };
  if (p === "d30") return { from: addDays(today, -29), to: today };
  return { from: today, to: today };
}

const STATUS_TONE: Record<SiteMove["status"], BadgeTone> = { pending: "warning", unknown: "warning", done: "success", failed: "danger", returned: "neutral" };

// The clock is read when staff click, never while the window renders.
const todayKey = () => dayKey(Date.now());
/** The days make a period the check takes (the server holds the same rule). */
const checkable = (d: Days) => logPeriod(d.from, d.to, Date.now()) !== null;

export function TransferAuditButton({ userId, product, name, username }: { userId: number; product: TransferGameId; name: string; username: string }) {
  const { t } = useI18n();
  const tc = t.admin.content.transferGames.member.check;
  const [open, setOpen] = useState(false);
  const [preset, setPreset] = useState<Preset>("today");
  const [days, setDays] = useState<Days>({ from: "", to: "" });
  const [today, setToday] = useState("");
  const [tab, setTab] = useState<Tab>("rounds");
  // Each tab's reading of the current period; null until the tab is opened for it.
  const [rounds, setRounds] = useState<Load<RoundsPage> | null>(null);
  const [credit, setCredit] = useState<Load<CreditCheck> | null>(null);
  const [, startTransition] = useTransition();
  // Each tab shows only the answer to its latest question: an earlier one, or one for another period, may come back later.
  const asked = useRef({ rounds: 0, credit: 0 });
  const tabsId = useId();

  const loadRounds = (d: Days, page: number) => {
    const n = ++asked.current.rounds;
    setRounds({ state: "loading" });
    startTransition(async () => {
      const r = await transferRoundsAction(userId, product, d.from, d.to, page);
      if (n === asked.current.rounds) setRounds(r.ok ? { state: "ready", data: r.data } : { state: "error", error: r.error });
    });
  };
  const loadCredit = (d: Days) => {
    const n = ++asked.current.credit;
    setCredit({ state: "loading" });
    startTransition(async () => {
      const r = await transferCreditAction(userId, product, d.from, d.to);
      if (n === asked.current.credit) setCredit(r.ok ? { state: "ready", data: r.data } : { state: "error", error: r.error });
    });
  };
  /** A new period: the tab in view reads it, the other one when it is opened. */
  const period = (d: Days, on: Tab = tab) => {
    asked.current.rounds++;
    asked.current.credit++;
    setDays(d);
    setRounds(null);
    setCredit(null);
    setTab(on);
    if (on === "rounds") loadRounds(d, 1);
    else loadCredit(d);
  };

  const openWindow = () => {
    const now = todayKey();
    setToday(now);
    setPreset("today");
    setOpen(true);
    period(presetDays("today", now), "rounds");
  };
  const pick = (p: (typeof PRESETS)[number]) => {
    setPreset(p);
    period(presetDays(p, today));
  };
  const custom = (d: Days) => {
    setPreset("custom");
    // Read once both days make a period the check takes; until then the dates just change.
    if (checkable(d)) period(d);
    else setDays(d);
  };
  const openTab = (to: Tab) => {
    setTab(to);
    const current = to === "rounds" ? rounds : credit;
    if (current === null || current.state === "error") {
      if (to === "rounds") loadRounds(days, 1);
      else loadCredit(days);
    }
  };

  const flagged = credit?.state === "ready" ? credit.data.flagged : 0;
  // The inputs keep a period within LOG_MAX_DAYS days and not past today.
  const span = LOG_MAX_DAYS - 1;
  const toMax = days.from && addDays(days.from, span) < today ? addDays(days.from, span) : today;

  return (
    <>
      <Button size="sm" variant="secondary" aria-haspopup="dialog" onClick={openWindow}>
        <ScanSearch className="size-4" aria-hidden="true" />
        {tc.open}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} size="xl" title={fmt(tc.title, { game: name })} description={fmt(tc.description, { username })}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="no-scrollbar -mx-1 flex max-w-full gap-1 overflow-x-auto px-1">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={preset === p}
                  onClick={() => pick(p)}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors",
                    preset === p ? "bg-ink text-white" : "border border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink",
                  )}
                >
                  {tc.presets[p]}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <CalendarRange className="size-4 text-ink-3" aria-hidden="true" />
              <input
                type="date"
                aria-label={tc.from}
                value={days.from}
                min={addDays(days.to || today, -span)}
                max={days.to || today}
                onChange={(e) => custom({ from: e.target.value, to: days.to })}
                className="h-9 rounded-control border border-line-strong bg-surface px-2 text-sm"
              />
              <span className="text-sm text-ink-3" aria-hidden="true">
                –
              </span>
              <input
                type="date"
                aria-label={tc.to}
                value={days.to}
                min={days.from}
                max={toMax}
                onChange={(e) => custom({ from: days.from, to: e.target.value })}
                className="h-9 rounded-control border border-line-strong bg-surface px-2 text-sm"
              />
            </div>
          </div>

          <div role="tablist" aria-label={fmt(tc.title, { game: name })} className="flex gap-1 border-b border-line">
            {(["rounds", "credit"] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`${tabsId}-${id}`}
                aria-controls={`${tabsId}-panel`}
                aria-selected={tab === id}
                onClick={() => openTab(id)}
                className={cn(
                  "-mb-px inline-flex h-10 items-center gap-2 border-b-2 px-3 text-sm font-medium",
                  tab === id ? "border-ink text-ink" : "border-transparent text-ink-3 hover:text-ink",
                )}
              >
                {tc.tabs[id]}
                {id === "credit" && flagged > 0 && <Badge tone="danger">{flagged}</Badge>}
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`${tabsId}-panel`} aria-labelledby={`${tabsId}-${tab}`} aria-busy={(tab === "rounds" ? rounds : credit)?.state !== "ready"}>
            {tab === "rounds" ? (
              <Loaded load={rounds ?? { state: "loading" }} retry={() => loadRounds(days, 1)}>
                {(data) => <Rounds data={data} retry={() => loadRounds(days, data.page)} turn={(p) => loadRounds(days, p)} />}
              </Loaded>
            ) : (
              <Loaded load={credit ?? { state: "loading" }} retry={() => loadCredit(days)}>
                {(data) => <Credit data={data} />}
              </Loaded>
            )}
          </div>
        </div>
      </Sheet>
    </>
  );
}

/** A tab's body: a placeholder while the game answers, the refusal with a way to ask again, or the data. */
function Loaded<T>({ load, retry, children }: { load: Load<T>; retry: () => void; children: (data: T) => ReactNode }) {
  const tc = useI18n().t.admin.content.transferGames.member.check;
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
          {tc.retry}
        </Button>
      </div>
    );
  return <>{children(load.data)}</>;
}

const credits = (satang: number | null) => (satang === null ? "–" : <Money satang={satang} decimals="auto" />);

/** Before → after, as the game recorded the member's credit around a round or a move. */
function BeforeAfter({ before, after }: { before: number | null; after: number | null }) {
  return (
    <span className="tnum whitespace-nowrap text-ink-2">
      {credits(before)} → {credits(after)}
    </span>
  );
}

const resultTone = (satang: number) => (satang > 0 ? "text-success" : satang < 0 ? "text-danger" : "");

function Rounds({ data, retry, turn }: { data: RoundsPage; retry: () => void; turn: (page: number) => void }) {
  const { t } = useI18n();
  const tg = t.admin.content.transferGames;
  const tc = tg.member.check;
  const tr = tc.rounds;
  const result = data.win - data.bet;
  if (data.busy)
    return (
      <div className="flex flex-col items-start gap-3 rounded-card bg-warning-soft px-4 py-3 text-sm">
        <p>{tc.busy}</p>
        <Button size="sm" variant="secondary" onClick={retry}>
          <RefreshCw className="size-4" aria-hidden="true" />
          {tc.retry}
        </Button>
      </div>
    );
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid gap-3 sm:grid-cols-4">
        <Figure label={tr.count}>{data.total.toLocaleString("en-US")}</Figure>
        <Figure label={tr.bet}>
          <Money satang={data.bet} decimals="auto" />
        </Figure>
        <Figure label={tr.win}>
          <Money satang={data.win} decimals="auto" />
        </Figure>
        <Figure label={tr.result} hint={tr.resultHint} tone={result > 0 ? "good" : result < 0 ? "bad" : undefined}>
          <Money satang={result} sign decimals="auto" />
        </Figure>
      </dl>
      {data.rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-3">{tr.empty}</p>
      ) : (
        <Table minWidth={720}>
          <thead>
            <tr>
              <Th>{tr.cols.time}</Th>
              <Th>{tr.cols.game}</Th>
              <Th align="right">{tr.cols.bet}</Th>
              <Th align="right">{tr.cols.win}</Th>
              <Th align="right">{tr.cols.result}</Th>
              <Th align="right">{tr.cols.credit}</Th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r, i) =>
              r.kind === "credit" ? (
                // A move of credit the game lists among the rounds (918Kiss does): no bet, no win.
                <tr key={i}>
                  <Td className="tnum whitespace-nowrap text-ink-2">{r.at === null ? "–" : formatStamp(r.at)}</Td>
                  <Td colSpan={4}>
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge tone="outline">{tr.move}</Badge>
                      <Money satang={r.amount} sign decimals="auto" className="font-semibold" />
                      <span className="text-xs text-ink-3">{r.amount > 0 ? tg.into : tg.outOf}</span>
                    </span>
                  </Td>
                  <Td align="right">
                    <BeforeAfter before={r.before} after={r.after} />
                  </Td>
                </tr>
              ) : (
                <tr key={i}>
                  <Td className="tnum whitespace-nowrap text-ink-2">{r.at === null ? "–" : formatStamp(r.at)}</Td>
                  <Td>{r.game || "–"}</Td>
                  <Td align="right">
                    <Money satang={r.bet} decimals="auto" />
                  </Td>
                  <Td align="right">
                    <Money satang={r.win} decimals="auto" />
                  </Td>
                  <Td align="right">
                    <Money satang={r.win - r.bet} sign decimals="auto" className={cn("font-semibold", resultTone(r.win - r.bet))} />
                  </Td>
                  <Td align="right">
                    <BeforeAfter before={r.before} after={r.after} />
                  </Td>
                </tr>
              ),
            )}
          </tbody>
        </Table>
      )}
      {data.pages > 1 && (
        <nav className="flex items-center justify-end gap-2" aria-label={fmt(tc.page, { page: data.page, pages: data.pages })}>
          <Button size="sm" variant="secondary" disabled={data.page <= 1} onClick={() => turn(data.page - 1)}>
            <ChevronLeft className="size-4" aria-hidden="true" />
            {tc.prev}
          </Button>
          <span className="tnum text-sm text-ink-2">{fmt(tc.page, { page: data.page, pages: data.pages })}</span>
          <Button size="sm" variant="secondary" disabled={data.page >= data.pages} onClick={() => turn(data.page + 1)}>
            {tc.next}
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </nav>
      )}
    </div>
  );
}

function Credit({ data }: { data: CreditCheck }) {
  const { t } = useI18n();
  const tg = t.admin.content.transferGames;
  const tc = tg.member.check;
  const tk = tc.credit;
  const { game, site } = data.totals;
  const siteSays = (satang: number) => fmt(tk.siteSays, { amount: money(satang) });
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid gap-3 sm:grid-cols-2">
        <Figure label={tg.into} hint={siteSays(site.into)} tone={game.into !== site.into ? "bad" : undefined}>
          <Money satang={game.into} decimals="auto" />
        </Figure>
        <Figure label={tg.outOf} hint={siteSays(site.out)} tone={game.out !== site.out ? "bad" : undefined}>
          <Money satang={game.out} decimals="auto" />
        </Figure>
      </dl>

      {data.flagged === 0 ? (
        <p role="status" className="flex items-center gap-2 rounded-card bg-success-soft px-4 py-3 text-sm text-success">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          {tk.ok}
        </p>
      ) : (
        <p role="status" className="flex items-center gap-2 rounded-card bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          {fmt(tk.flagged, { n: data.flagged })}
        </p>
      )}
      {!data.complete && <p className="rounded-card bg-warning-soft px-4 py-3 text-sm">{fmt(tk.partial, { n: data.lines.length })}</p>}

      {data.missing.length > 0 && (
        <section className="rounded-card border border-danger px-4 py-3">
          <h3 className="mb-2 text-sm font-semibold text-danger">{tk.missingTitle}</h3>
          <ul className="flex flex-col gap-2 text-sm">
            {data.missing.map((m) => (
              <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="tnum text-ink-2">{formatStamp(m.createdAt)}</span>
                <span className="min-w-0 flex-1">
                  <SiteSource move={m} />
                  <span className="block font-mono text-xs break-all text-ink-3">{m.orderId}</span>
                </span>
                <Money satang={m.amount} sign decimals="auto" className="font-semibold" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.lines.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-3">{tk.empty}</p>
      ) : (
        <Table minWidth={720}>
          <thead>
            <tr>
              <Th>{tk.cols.time}</Th>
              <Th align="right">{tk.cols.amount}</Th>
              <Th align="right">{tk.cols.credit}</Th>
              <Th>{tk.cols.source}</Th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((l, i) => (
              <tr key={l.id || i} className={l.problem ? "row-wait" : undefined}>
                <Td className="tnum align-top whitespace-nowrap text-ink-2">{l.at === null ? "–" : formatStamp(l.at)}</Td>
                <Td align="right" className="align-top">
                  <Money satang={l.amount} sign decimals="auto" className="font-semibold" />
                  <span className="block text-xs text-ink-3">{l.amount > 0 ? tg.into : tg.outOf}</span>
                </Td>
                <Td align="right" className="align-top">
                  <BeforeAfter before={l.before} after={l.after} />
                </Td>
                <Td className="align-top">
                  <LineSource line={l} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}

/** Who moved it on the website: the member, a staff member, or the account's closing, with the move's status. */
function SiteSource({ move }: { move: SiteMove }) {
  const tg = useI18n().t.admin.content.transferGames;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Badge tone={STATUS_TONE[move.status]}>{tg.status[move.status]}</Badge>
      <span>
        {tg.by[move.reason]}
        {move.staff && ` · ${move.staff}`}
      </span>
    </span>
  );
}

function LineSource({ line }: { line: CheckedLine }) {
  const { t } = useI18n();
  const tk = t.admin.content.transferGames.member.check.credit;
  const problem =
    line.problem === null || line.problem === "outside"
      ? null
      : line.problem === "amount"
        ? fmt(tk.problems.amount, { amount: money(line.site!.amount, true) })
        : tk.problems[line.problem];
  return (
    <div className="flex flex-col gap-1 text-sm">
      {line.site ? (
        <SiteSource move={line.site} />
      ) : (
        <span className="flex flex-wrap items-center gap-1.5">
          <Badge tone="danger">{tk.outside}</Badge>
          {line.by && <span className="text-ink-2">{fmt(tk.by, { name: line.by })}</span>}
        </span>
      )}
      {problem && <span className={cn("font-medium", line.problem === "open" ? "text-warning" : "text-danger")}>{problem}</span>}
      {line.matchedBy === "time" && <span className="text-xs text-ink-3">{tk.byTime}</span>}
      <span className="text-xs text-ink-3">
        {tk.order} <span className="font-mono break-all">{line.orderId || line.site?.orderId || "–"}</span>
        {line.ip && <span className="tnum"> · IP {line.ip}</span>}
      </span>
    </div>
  );
}
