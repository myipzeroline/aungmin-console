/*
 * The holiday themes, switched on by date: staff give each a span of days ("MM-DD", Bangkok time) on the
 * back office's theme page, kept with the chosen theme (settings key "theme"), and the same span comes round
 * every year. A span may run over the new year (27 December to 5 January). The member site holds the same
 * file (src/lib/seasons.ts): change both together.
 */
export const SEASONS = ["christmas", "newyear"] as const;
export type SeasonId = (typeof SEASONS)[number];
export type Season = { on: boolean; from: string; to: string };
export type Seasons = Record<SeasonId, Season>;

export const DEFAULT_SEASONS: Seasons = {
  christmas: { on: true, from: "12-01", to: "12-26" },
  newyear: { on: true, from: "12-27", to: "01-05" },
};

const BANGKOK = 7 * 3_600_000;

/** "MM-DD", a real day of the year (29 February included). */
export const isDay = (v: unknown): v is string => typeof v === "string" && /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v) && !/^(02-3|0[469]-31|11-31)/.test(v);

/** A stored schedule, each season kept to what it may be (anything missing or wrong: its default). */
export function readSeasons(stored: unknown): Seasons {
  const raw = (stored ?? {}) as Partial<Record<SeasonId, Partial<Season>>>;
  const one = (id: SeasonId): Season => {
    const s = raw[id] ?? {};
    const d = DEFAULT_SEASONS[id];
    return { on: typeof s.on === "boolean" ? s.on : d.on, from: isDay(s.from) ? s.from : d.from, to: isDay(s.to) ? s.to : d.to };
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

/** The year the New Year theme greets: in December the coming one, from January the one just begun. */
export function newYearOf(now: number) {
  const d = new Date(now + BANGKOK);
  return d.getUTCMonth() === 11 ? d.getUTCFullYear() + 1 : d.getUTCFullYear();
}

/** The first moment of that year in Bangkok. */
export const newYearAt = (year: number) => Date.UTC(year, 0, 1) - BANGKOK;
