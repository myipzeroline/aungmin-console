/*
 * The holiday themes, switched on by date: for each holiday staff give a span of days ("MM-DD", Bangkok time)
 * and choose which of its looks shows, on the back office's theme page; kept with the chosen theme (settings
 * key "theme"), and the same span comes round every year. A span may run over the new year (27 December to
 * 5 January). The member site holds the same file (src/lib/seasons.ts): change both together.
 */
export const SEASONS = ["christmas", "newyear"] as const;
export type SeasonId = (typeof SEASONS)[number];

/** Each holiday's looks, its first look first: the one that shows until staff choose another. */
export const SEASON_THEMES = { christmas: ["christmas", "frost"], newyear: ["newyear", "gala"] } as const satisfies Record<SeasonId, readonly string[]>;
export type HolidayThemeId = (typeof SEASON_THEMES)[SeasonId][number];

export type Season = { on: boolean; from: string; to: string; theme: HolidayThemeId };
export type Seasons = Record<SeasonId, Season>;

export const DEFAULT_SEASONS: Seasons = {
  christmas: { on: true, from: "12-01", to: "12-26", theme: "christmas" },
  newyear: { on: true, from: "12-27", to: "01-05", theme: "newyear" },
};

const BANGKOK = 7 * 3_600_000;

/** "MM-DD", a real day of the year (29 February included). */
export const isDay = (v: unknown): v is string => typeof v === "string" && /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v) && !/^(02-3|0[469]-31|11-31)/.test(v);

/** Whether a look is one of this holiday's. */
export const isSeasonTheme = (id: SeasonId, v: unknown): v is HolidayThemeId => (SEASON_THEMES[id] as readonly unknown[]).includes(v);

/** The holiday a look belongs to, if it is a holiday's look. */
export const seasonOfTheme = (v: unknown): SeasonId | null => SEASONS.find((id) => isSeasonTheme(id, v)) ?? null;

/** A stored schedule, each season kept to what it may be (anything missing or wrong: its default). */
export function readSeasons(stored: unknown): Seasons {
  const raw = (stored ?? {}) as Partial<Record<SeasonId, Partial<Record<keyof Season, unknown>>>>;
  const one = (id: SeasonId): Season => {
    const s = raw[id] ?? {};
    const d = DEFAULT_SEASONS[id];
    return {
      on: typeof s.on === "boolean" ? s.on : d.on,
      from: isDay(s.from) ? s.from : d.from,
      to: isDay(s.to) ? s.to : d.to,
      theme: isSeasonTheme(id, s.theme) ? s.theme : d.theme,
    };
  };
  return { christmas: one("christmas"), newyear: one("newyear") };
}

/** The day of the year it is in Bangkok, "MM-DD". */
export const bangkokDay = (now: number) => new Date(now + BANGKOK).toISOString().slice(5, 10);

const within = (day: string, { from, to }: Season) => (from <= to ? day >= from && day <= to : day >= from || day <= to);

/** The holiday showing now, if any (Christmas first where two spans meet). */
export function seasonNow(seasons: Seasons, now: number): SeasonId | null {
  const day = bangkokDay(now);
  return SEASONS.find((id) => seasons[id].on && within(day, seasons[id])) ?? null;
}

/** The look showing now: the chosen look of the holiday whose days these are, if any. */
export function holidayThemeNow(seasons: Seasons, now: number): HolidayThemeId | null {
  const id = seasonNow(seasons, now);
  return id ? seasons[id].theme : null;
}

/** The year the New Year theme greets: in December the coming one, from January the one just begun. */
export function newYearOf(now: number) {
  const d = new Date(now + BANGKOK);
  return d.getUTCMonth() === 11 ? d.getUTCFullYear() + 1 : d.getUTCFullYear();
}

/** The year the New Year theme greets next: in January the one just begun, otherwise the coming one. */
export function comingNewYear(now: number) {
  const d = new Date(now + BANGKOK);
  return d.getUTCMonth() === 0 ? d.getUTCFullYear() : d.getUTCFullYear() + 1;
}

/** The first moment of that year in Bangkok. */
export const newYearAt = (year: number) => Date.UTC(year, 0, 1) - BANGKOK;
