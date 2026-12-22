"use client";

import { CalendarRange, Check, Sparkles } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { useConfirm } from "@/components/admin/confirm";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { SEASONS, type Season, type SeasonId, type Seasons } from "@/domain/seasons";
import { DEFAULT_THEME, THEME_ART, THEME_GROUPS, THEMES, themeColors, type MainThemeId, type ThemeId } from "@/domain/themes";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/format";
import { cn } from "@/lib/cn";
import { saveSeasonsAction, saveThemeAction } from "@/server/actions/admin";

/** The member site's cream text: the same in every theme (gold comes with the theme). */
const CREAM = "oklch(0.96 0.012 80)";

/**
 * A small slice of the member site's home page in one theme: the header bar, the sign-up button, the
 * section tabs and a balance card, drawn with the colours that theme gives the site.
 */
function SitePreview({ id, label }: { id: ThemeId; label: string }) {
  const { t } = useI18n();
  const p = t.admin.shell.theme;
  const c = themeColors(id);
  const tab = "flex h-7 flex-1 items-center justify-center gap-1 rounded-[9px] text-[11px] font-semibold";
  // The theme's painted icons, as the member site draws them in this theme
  const icon = (name: "slot-machine" | "wheel" | "calendar") => (
    // eslint-disable-next-line @next/next/no-img-element -- a 192px painted icon shown at 16px, outside the sign-in check
    <img src={`/static/theme-art/${THEME_ART[id]}/${name}.webp`} alt="" width={16} height={16} className="size-4 shrink-0" />
  );
  return (
    <div
      role="img"
      aria-label={label}
      className="overflow-hidden rounded-[14px] border"
      style={{ borderColor: c.gold700, background: `radial-gradient(120% 70% at 50% -25%, ${c.glow}, transparent 70%), ${c.velvet950}` }}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2" style={{ background: `linear-gradient(180deg, ${c.ruby700}, ${c.ruby800})`, borderBottom: `1px solid ${c.gold700}` }}>
        <span className="text-sm font-bold tracking-tight" style={{ color: c.gold300 }}>
          {t.common.brand}
        </span>
        <span className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold" style={{ color: CREAM, boxShadow: `inset 0 0 0 1px ${c.gold600}` }}>
          {p.previewSignIn}
        </span>
      </div>
      <div className="flex flex-col gap-2.5 p-3">
        <span
          className="grid h-9 place-items-center rounded-[11px] text-xs font-semibold"
          style={{ color: c.ctaInk, background: `linear-gradient(180deg, ${c.ctaTop}, ${c.ctaMid} 55%, ${c.ctaBottom})`, boxShadow: `inset 0 1px 0 ${c.ctaSheen}, inset 0 -2px 0 ${c.ctaEdge}` }}
        >
          {p.previewJoin}
        </span>
        <div className="flex gap-1.5">
          <span className={tab} style={{ color: c.gold300, border: `1px solid ${c.gold400}`, background: `radial-gradient(110% 90% at 50% 12%, ${c.ruby600}, ${c.ruby800})` }}>
            {icon("slot-machine")}
            {p.previewGames}
          </span>
          {(
            [
              [p.previewWheel, "wheel"],
              [p.previewCheckin, "calendar"],
            ] as const
          ).map(([word, name]) => (
            <span key={word} className={tab} style={{ color: c.mist, border: `1px solid ${c.velvet700}`, background: c.velvet900 }}>
              {icon(name)}
              {word}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 rounded-[11px] px-3 py-2" style={{ background: c.velvet850, boxShadow: `inset 0 0 0 1px ${c.gold700}` }}>
          <span className="min-w-0">
            <span className="block text-[10px]" style={{ color: c.mist }}>
              {p.previewBalance}
            </span>
            <span className="tnum block text-base leading-tight font-bold" style={{ color: c.gold300 }}>
              ฿12,480.00
            </span>
          </span>
          <span
            className="shrink-0 rounded-[9px] px-3 py-1.5 text-[11px] font-semibold"
            style={{ color: c.goldInk, background: `linear-gradient(180deg, ${c.gold300}, ${c.gold400} 50%, ${c.gold500})` }}
          >
            {p.previewDeposit}
          </span>
        </div>
      </div>
    </div>
  );
}

/** One theme's card: how the site looks in it, its name, words and moving light; under them, what to do with it. */
function ThemeCard({ id, on, children }: { id: ThemeId; on: boolean; children: ReactNode }) {
  const { t: d } = useI18n();
  const sh = d.admin.shell;
  const name = sh.themes[id].name;
  const c = themeColors(id);
  return (
    <article className={cn("flex h-full flex-col overflow-hidden rounded-card border bg-surface shadow-card", on ? "border-brand ring-2 ring-brand/30" : "border-line")}>
      <div className="bg-panel p-3">
        <SitePreview id={id} label={fmt(sh.theme.previewLabel, { name })} />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <span className="flex shrink-0 -space-x-1.5 pt-0.5" aria-hidden="true">
            {[c.velvet900, c.ruby500, c.gold400].map((swatch) => (
              <span key={swatch} className="size-5 rounded-full border-2 border-surface" style={{ background: swatch }} />
            ))}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-ink">
              {name} {id === DEFAULT_THEME && <span className="text-xs font-normal text-ink-3">{sh.theme.original}</span>}
            </h3>
            <p className="text-sm text-ink-2">{sh.themes[id].description}</p>
            <p className="mt-1.5 flex items-start gap-1.5 text-sm text-ink-3">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
              {fmt(sh.theme.effect, { effect: sh.themes[id].effect })}
            </p>
          </div>
        </div>
        <div className="mt-auto">{children}</div>
      </div>
    </article>
  );
}

/**
 * The member site's themes, each shown as it would look: the main ones to choose from (choosing one changes the
 * member site and tints the back office), then the holiday themes, which show by date between the days set here.
 */
export function ThemePicker({ current, seasons, showing }: { current: MainThemeId; seasons: Seasons; showing: ThemeId }) {
  const { t: d } = useI18n();
  const sh = d.admin.shell;
  const toast = useToast();
  const ask = useConfirm();
  const [pending, start] = useTransition();
  const [saving, setSaving] = useState<ThemeId | null>(null);
  const holiday = SEASONS.find((id) => id === showing);
  return (
    <div className="flex flex-col gap-8">
      {holiday ? (
        <p className="flex items-start gap-2 rounded-card border border-brand/40 bg-brand-soft px-4 py-3 text-sm text-brand-soft-ink">
          <CalendarRange className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {fmt(sh.theme.holidayNow, { name: sh.themes[holiday].name, to: dayLabel(seasons[holiday].to, sh.theme.months), main: sh.themes[current].name })}
        </p>
      ) : null}

      {THEME_GROUPS.filter((g) => g !== "festive").map((group) => (
        <section key={group} aria-labelledby={`themes-${group}`}>
          <h2 id={`themes-${group}`} className="mb-3 text-base font-semibold text-ink">
            {sh.theme.groups[group]}
          </h2>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {THEMES.filter((t) => t.group === group).map((t) => {
              const on = t.id === current;
              const name = sh.themes[t.id].name;
              return (
                <li key={t.id}>
                  <ThemeCard id={t.id} on={on}>
                    {on ? (
                      <p className="inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-brand">
                        <Check className="size-4" aria-hidden="true" />
                        {sh.theme.active}
                      </p>
                    ) : (
                      <Button
                        variant="secondary"
                        loading={pending && saving === t.id}
                        disabled={pending}
                        onClick={async () => {
                          const answer = await ask({
                            title: sh.confirm.changeTheme,
                            details: [[sh.theme.active, `${sh.themes[current].name} → ${name}`]],
                            note: sh.confirm.changeThemeNote,
                            confirmLabel: fmt(sh.theme.use, { name }),
                          });
                          if (!answer.ok) return;
                          setSaving(t.id);
                          start(async () => {
                            const r = await saveThemeAction(t.id);
                            if (r.ok) toast.success(r.message ?? sh.theme.changed);
                            else toast.error(r.error);
                          });
                        }}
                      >
                        {fmt(sh.theme.use, { name })}
                      </Button>
                    )}
                  </ThemeCard>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <HolidayThemes seasons={seasons} showing={showing} />
    </div>
  );
}

/** Days in each month (29 February is a day the holidays may use; it simply comes round in leap years). */
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const pad = (n: number) => String(n).padStart(2, "0");

/** "12-01" as the dictionary writes it: "1 ธ.ค.". */
function dayLabel(day: string, months: readonly string[]) {
  const [m, d] = day.split("-").map(Number);
  return `${d} ${months[m - 1]}`;
}

/** A day of the year, "MM-DD", as a day and a month to pick. */
function DayPicker({ label, value, onChange, disabled }: { label: string; value: string; onChange: (next: string) => void; disabled: boolean }) {
  const { t: d } = useI18n();
  const th = d.admin.shell.theme;
  const [m, day] = value.split("-").map(Number);
  return (
    <fieldset className="flex flex-col gap-1" disabled={disabled}>
      <legend className="mb-1 text-xs font-semibold text-ink-2">{label}</legend>
      <div className="flex gap-2">
        <Select aria-label={`${label} ${th.day}`} value={day} onChange={(e) => onChange(`${pad(m)}-${pad(Number(e.target.value))}`)} className="w-20">
          {Array.from({ length: MONTH_DAYS[m - 1] }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </Select>
        <Select
          aria-label={`${label} ${th.month}`}
          value={m}
          onChange={(e) => {
            const month = Number(e.target.value);
            onChange(`${pad(month)}-${pad(Math.min(day, MONTH_DAYS[month - 1]))}`);
          }}
          className="flex-1"
        >
          {th.months.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </Select>
      </div>
    </fieldset>
  );
}

/** Christmas and the New Year: each on or off, and its days; one button saves both. */
function HolidayThemes({ seasons, showing }: { seasons: Seasons; showing: ThemeId }) {
  const { t: d } = useI18n();
  const sh = d.admin.shell;
  const toast = useToast();
  const [draft, setDraft] = useState<Seasons>(seasons);
  const [pending, start] = useTransition();
  const changed = SEASONS.some((id) => draft[id].on !== seasons[id].on || draft[id].from !== seasons[id].from || draft[id].to !== seasons[id].to);
  const set = (id: SeasonId, patch: Partial<Season>) => setDraft((s) => ({ ...s, [id]: { ...s[id], ...patch } }));
  return (
    <section aria-labelledby="themes-festive">
      <h2 id="themes-festive" className="text-base font-semibold text-ink">
        {sh.theme.groups.festive}
      </h2>
      <p className="mt-1 mb-3 max-w-prose text-sm text-ink-2">{sh.theme.festiveIntro}</p>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {SEASONS.map((id) => {
          const s = draft[id];
          const now = showing === id;
          return (
            <li key={id}>
              <ThemeCard id={id} on={now}>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className={cn("text-sm font-semibold", now ? "text-brand" : s.on ? "text-ink-2" : "text-ink-3")}>
                      {now ? sh.theme.showingNow : s.on ? fmt(sh.theme.everyYear, { from: dayLabel(s.from, sh.theme.months), to: dayLabel(s.to, sh.theme.months) }) : sh.theme.off}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={s.on}
                      aria-label={`${sh.theme.seasonOn}: ${sh.themes[id].name}`}
                      onClick={() => set(id, { on: !s.on })}
                      className={cn("inline-flex h-8 w-14 shrink-0 items-center rounded-full px-1 transition-colors", s.on ? "justify-end bg-success" : "justify-start bg-ink-3")}
                    >
                      <span className="size-6 rounded-full bg-white shadow-card" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <DayPicker label={sh.theme.from} value={s.from} onChange={(from) => set(id, { from })} disabled={!s.on} />
                    <DayPicker label={sh.theme.to} value={s.to} onChange={(to) => set(id, { to })} disabled={!s.on} />
                  </div>
                </div>
              </ThemeCard>
            </li>
          );
        })}
      </ul>
      <Button
        className="mt-4"
        loading={pending}
        disabled={pending || !changed}
        onClick={() =>
          start(async () => {
            const r = await saveSeasonsAction(draft);
            if (r.ok) toast.success(r.message ?? sh.theme.seasonsSaved);
            else toast.error(r.error);
          })
        }
      >
        {sh.theme.saveSeasons}
      </Button>
    </section>
  );
}
