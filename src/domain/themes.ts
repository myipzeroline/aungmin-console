/**
 * The member site's colour themes: sixteen that look clearly apart (each with its own moving light on the member
 * site), and two looks for each holiday that show between the days staff set (domain/seasons). The member site draws its
 * velvet surfaces, ruby actions, grey text and gold from a theme's numbers (its globals.css, :root[data-theme]);
 * these numbers mirror that file, so the back office's previews show what members will see. Names, descriptions
 * and each theme's light live in the admin dictionary (shell.themes).
 *
 * velvet: hue, chroma multiplier and lightness lift of the surfaces; accent: hue and chroma multiplier of
 * the actions; gold: lightness shift, chroma multiplier and hue shift of the gold (the house gold: 0, 1, 0).
 */
import type { HolidayThemeId } from "@/domain/seasons";

const HOUSE_GOLD = { l: 0, c: 1, h: 0 } as const;

export const THEME_GROUPS = ["house", "casino", "games", "style", "festive"] as const;

/** A light main button with dark lettering, for a colour that only shines when light (yellow, arena's flame, neon). */
type Cta = { top: string; mid: string; bottom: string; edge: string; sheen: string; ink: string };

const YELLOW_CTA: Cta = {
  top: "oklch(0.905 0.17 98)",
  mid: "oklch(0.85 0.17 92)",
  bottom: "oklch(0.78 0.155 85)",
  edge: "oklch(0.66 0.135 75)",
  sheen: "oklch(0.98 0.06 100 / 0.7)",
  ink: "oklch(0.25 0.05 70)",
};

/** Galaxy's main button: the logo's gold with dark violet lettering (the royal tiger's letters it in dark magenta). */
const LOGO_GOLD_CTA: Cta = {
  top: "oklch(0.92 0.1 95)",
  mid: "oklch(0.84 0.15 86)",
  bottom: "oklch(0.74 0.15 74)",
  edge: "oklch(0.6 0.13 64)",
  sheen: "oklch(0.97 0.05 95 / 0.7)",
  ink: "oklch(0.2 0.06 292)",
};

/** Gold thread: the house gold as the main button, with dark lettering (the New Year). */
const GOLD_CTA: Cta = {
  top: "oklch(0.9 0.1 92)",
  mid: "oklch(0.84 0.135 86)",
  bottom: "oklch(0.75 0.135 78)",
  edge: "oklch(0.63 0.12 70)",
  sheen: "oklch(0.95 0.06 95 / 0.7)",
  ink: "oklch(0.25 0.05 55)",
};

/** Kick789's flame: amber to burnt orange, with navy lettering. */
const FLAME_CTA: Cta = {
  top: "oklch(0.84 0.13 76)",
  mid: "oklch(0.75 0.165 58)",
  bottom: "oklch(0.67 0.185 45)",
  edge: "oklch(0.55 0.17 38)",
  sheen: "oklch(0.95 0.05 88 / 0.7)",
  ink: "oklch(0.22 0.06 262)",
};

/** The logo's gold with lettering in the theme's own dark (aurora's teal, deep space's ink, twilight's plum). */
const logoGold = (ink: string): Cta => ({ ...LOGO_GOLD_CTA, ink });

/** Platinum: polished silver with near-black lettering. */
const SILVER_CTA: Cta = {
  top: "oklch(0.95 0.004 250)",
  mid: "oklch(0.87 0.008 250)",
  bottom: "oklch(0.77 0.012 250)",
  edge: "oklch(0.62 0.014 250)",
  sheen: "oklch(0.99 0.002 250 / 0.75)",
  ink: "oklch(0.22 0.01 255)",
};

/** Rose gold: peach light to rose, with mocha lettering. */
const ROSE_CTA: Cta = {
  top: "oklch(0.9 0.05 55)",
  mid: "oklch(0.82 0.075 42)",
  bottom: "oklch(0.72 0.085 30)",
  edge: "oklch(0.58 0.08 22)",
  sheen: "oklch(0.97 0.025 55 / 0.7)",
  ink: "oklch(0.25 0.045 20)",
};

/** Christmas red (pine Christmas's own button) for silver Christmas, whose actions are frost blue. */
const XMAS_RED_CTA: Cta = {
  top: "oklch(0.57 0.21 25)",
  mid: "oklch(0.49 0.194 24)",
  bottom: "oklch(0.41 0.163 23)",
  edge: "oklch(0.33 0.126 22)",
  sheen: "oklch(0.8 0.105 22 / 0.55)",
  ink: "oklch(0.96 0.012 80)",
};

/** Vegas's neon sign: cyan light with dark magenta lettering. */
const NEON_CTA: Cta = {
  top: "oklch(0.9 0.11 192)",
  mid: "oklch(0.82 0.13 198)",
  bottom: "oklch(0.72 0.13 208)",
  edge: "oklch(0.58 0.12 215)",
  sheen: "oklch(0.97 0.05 192 / 0.7)",
  ink: "oklch(0.22 0.06 325)",
};

export type ThemeGroup = (typeof THEME_GROUPS)[number];

export const THEMES = [
  /** Royal tiger (ราชาเสือ), AungMin's house look from its logo: a night with a magenta glow, hot-pink neon chosen, gold main buttons; neon haze and gold sparkles */
  { id: "tiger", group: "house", velvet: { h: 338, c: 1.3, l: 0 }, accent: { h: 350, c: 1.12 }, gold: { l: 0, c: 1.15, h: 0 }, mist: 338, cta: logoGold("oklch(0.2 0.07 340)") },
  /** Galaxy (ม่วงกาแล็กซี), the look of Genz789 (the site this one was copied from) from its logo: night violet, cyan for what is chosen, gold main buttons; stars */
  { id: "galaxy", group: "house", velvet: { h: 292, c: 1.55, l: 0.025 }, accent: { h: 212, c: 0.5 }, gold: { l: 0, c: 1.08, h: 0 }, mist: 292, cta: LOGO_GOLD_CTA },
  /** Aurora (ออโรร่า): a polar night in deep teal, emerald for what is chosen, gold main buttons; aurora curtains */
  { id: "aurora", group: "house", velvet: { h: 198, c: 1.1, l: 0 }, accent: { h: 158, c: 0.6 }, gold: HOUSE_GOLD, mist: 195, cta: logoGold("oklch(0.2 0.05 200)") },
  /** Deep space (ห้วงอวกาศ): ink black with a hint of blue, azure for what is chosen, gold main buttons; warp streaks */
  { id: "space", group: "house", velvet: { h: 255, c: 0.3, l: -0.012 }, accent: { h: 240, c: 0.62 }, gold: HOUSE_GOLD, mist: 245, cta: logoGold("oklch(0.2 0.03 255)") },
  /** Twilight (สนธยา): dusk purple, sunset amber for what is chosen, gold main buttons; clouds and a low sun */
  { id: "twilight", group: "house", velvet: { h: 305, c: 1.05, l: 0.01 }, accent: { h: 52, c: 0.68 }, gold: HOUSE_GOLD, mist: 310, cta: logoGold("oklch(0.2 0.06 305)") },
  /** Ruby velvet (แดงกำมะหยี่): PussyMobi's look, the site this one was copied from; embers */
  { id: "ruby", group: "casino", velvet: { h: 18, c: 1, l: 0 }, accent: { h: 18, c: 1 }, gold: HOUSE_GOLD, mist: 40 },
  /** Neon Vegas (นีออนเวกัส): a magenta-black night, hot-pink neon chosen, neon-cyan main buttons; neon bokeh */
  { id: "vegas", group: "casino", velvet: { h: 325, c: 1.25, l: 0 }, accent: { h: 352, c: 1 }, gold: HOUSE_GOLD, mist: 325, cta: NEON_CTA },
  /** Jackpot gold (ทองแจ็คพอต): amber-brown ground, golden-yellow gold, bright yellow main buttons; coin glints */
  { id: "yellow", group: "casino", velvet: { h: 70, c: 0.6, l: 0.008 }, accent: { h: 78, c: 0.55 }, gold: { l: 0.012, c: 1.12, h: 6 }, mist: 75, cta: YELLOW_CTA },
  /** Classic black and gold (ดำทองคลาสสิก): pure black #080808, classic gold #D4AF37; gold dust */
  { id: "classic", group: "casino", velvet: { h: 85, c: 0.05, l: -0.011 }, accent: { h: 72, c: 0.57 }, gold: { l: -0.0735, c: 1.03, h: 5 }, mist: 80 },
  /** Stadium (สนามกีฬา): Kick789's night stadium, navy ground, electric-blue actions, flame-orange main buttons; floodlights */
  { id: "arena", group: "games", velvet: { h: 264, c: 1.7, l: 0 }, accent: { h: 258, c: 1 }, gold: HOUSE_GOLD, mist: 255, cta: FLAME_CTA },
  /** Under the sea (ใต้ทะเล): deep sea with turquoise actions (fish and sea games); bubbles and sunbeams */
  { id: "ocean", group: "games", velvet: { h: 215, c: 1.2, l: 0 }, accent: { h: 196, c: 0.45 }, gold: HOUSE_GOLD, mist: 210 },
  /** Cyber (ไซเบอร์): blue-black with electric-violet actions; a neon grid */
  { id: "cyber", group: "games", velvet: { h: 268, c: 0.7, l: 0 }, accent: { h: 300, c: 1 }, gold: HOUSE_GOLD, mist: 268 },
  /** Thai temple gold (วัดไทยทอง): temple-roof green with vermilion-orange actions; lanterns */
  { id: "temple", group: "games", velvet: { h: 152, c: 1.05, l: 0 }, accent: { h: 38, c: 0.85 }, gold: HOUSE_GOLD, mist: 150 },
  /** Modern (โมเดิร์น): blue-grey black #12151A, soft gold #D8BC7E; a glass sheen */
  { id: "modern", group: "style", velvet: { h: 261, c: 0.4, l: 0.05 }, accent: { h: 76, c: 0.4 }, gold: { l: -0.035, c: 0.64, h: 0 }, mist: 255 },
  /** Sakura (ซากุระ): raspberry ground, hot-pink actions; falling petals */
  { id: "pink", group: "style", velvet: { h: 350, c: 1.8, l: 0.02 }, accent: { h: 355, c: 1.05 }, gold: HOUSE_GOLD, mist: 350 },
  /** Platinum (แพลตินัม): graphite black, every gold turned silver, silver main buttons; ripples on liquid metal */
  { id: "platinum", group: "style", velvet: { h: 255, c: 0.1, l: 0.012 }, accent: { h: 250, c: 0.12 }, gold: { l: 0.03, c: 0.08, h: 164 }, mist: 250, cta: SILVER_CTA },
  /** Rose gold (โรสโกลด์): mocha with a blush, rose for what is chosen, the gold turned rose gold; turning gems */
  { id: "rosegold", group: "style", velvet: { h: 28, c: 0.58, l: 0.012 }, accent: { h: 10, c: 0.6 }, gold: { l: -0.02, c: 0.66, h: -32 }, mist: 25, cta: ROSE_CTA },
  /** Pine Christmas (คริสต์มาสสนเขียว): pine-green night, cranberry-red actions and main buttons, the house gold; snow and lights */
  { id: "christmas", group: "festive", velvet: { h: 168, c: 1.2, l: -0.005 }, accent: { h: 22, c: 1.05 }, gold: HOUSE_GOLD, mist: 160 },
  /** Silver Christmas (คริสต์มาสสีเงิน): an ice-blue night, frost for what is chosen, silver, Christmas-red main buttons; baubles */
  { id: "frost", group: "festive", velvet: { h: 248, c: 1.3, l: 0 }, accent: { h: 222, c: 0.45 }, gold: { l: 0.03, c: 0.12, h: 150 }, mist: 240, cta: XMAS_RED_CTA },
  /** Midnight gold New Year (ปีใหม่ราตรีทอง): midnight navy-black, violet-blue chosen, champagne gold, gold main buttons; fireworks */
  { id: "newyear", group: "festive", velvet: { h: 268, c: 0.55, l: -0.008 }, accent: { h: 270, c: 0.8 }, gold: { l: 0.02, c: 0.85, h: -2 }, mist: 255, cta: GOLD_CTA },
  /** Gala New Year (ปีใหม่กาล่า): a copper ballroom, teal for what is chosen, rich gold main buttons; confetti */
  { id: "gala", group: "festive", velvet: { h: 45, c: 0.95, l: 0 }, accent: { h: 188, c: 0.5 }, gold: { l: 0.015, c: 1.05, h: 0 }, mist: 50, cta: GOLD_CTA },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export const DEFAULT_THEME: ThemeId = "tiger";
export const isThemeId = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v);

/** The themes staff choose as the site's own; the holidays' looks show by date instead. */
export type MainThemeId = Exclude<ThemeId, HolidayThemeId>;
export const isMainThemeId = (v: unknown): v is MainThemeId => isThemeId(v) && THEMES.find((t) => t.id === v)?.group !== "festive";

/**
 * Themes there were before the set was narrowed to ones that look clearly apart (2026-12-22): a site still
 * set to one shows the nearest theme kept. The member site maps them the same way (its server/theme.ts).
 */
export const RETIRED_THEMES: Readonly<Record<string, MainThemeId>> = {
  midnight: "arena",
  sapphire: "arena",
  blue: "arena",
  royal: "vegas",
  silk: "ruby",
  emerald: "temple",
  lime: "temple",
  onyx: "classic",
  champagne: "classic",
  royalgold: "classic",
  antique: "classic",
  gray: "modern",
};

/** A stored main theme as one of today's: a retired one as the nearest kept, anything else as the house look. */
export const mainThemeOf = (v: unknown): MainThemeId =>
  isMainThemeId(v) ? v : typeof v === "string" && v in RETIRED_THEMES ? RETIRED_THEMES[v] : (DEFAULT_THEME as MainThemeId);

/** The member site's cream lettering. */
const CREAM = "oklch(0.96 0.012 80)";

/** Four decimals at most, as the member site's stylesheet would compute them. */
const n = (v: number) => String(Math.round(v * 10_000) / 10_000);

/**
 * The painted icons and art follow the theme on the member site: one set per family of themes (its
 * src/lib/theme-art.ts holds the same map; change both together). The previews draw three of them from
 * public/static/theme-art/<family>.
 */
export const ART_FAMILIES = ["violet", "red", "pink", "green", "blue", "black"] as const;
export type ArtFamily = (typeof ART_FAMILIES)[number];
export const THEME_ART: Record<ThemeId, ArtFamily> = {
  tiger: "pink",
  galaxy: "violet",
  cyber: "violet",
  ruby: "red",
  christmas: "red",
  gala: "red",
  vegas: "pink",
  pink: "pink",
  twilight: "pink",
  rosegold: "pink",
  temple: "green",
  aurora: "green",
  arena: "blue",
  ocean: "blue",
  space: "blue",
  frost: "blue",
  classic: "black",
  modern: "black",
  yellow: "black",
  platinum: "black",
  newyear: "black",
};

/** The member site's colours under a theme (only those the back office's preview draws). */
export function themeColors(id: ThemeId) {
  const t: (typeof THEMES)[number] & { cta?: Cta } = THEMES.find((x) => x.id === id) ?? THEMES[0];
  const velvet = (l: number, c: number) => `oklch(${n(l + t.velvet.l)} ${n(c * t.velvet.c)} ${t.velvet.h})`;
  const ruby = (l: number, c: number, shift = 0, alpha?: number) => `oklch(${l} ${n(c * t.accent.c)} ${(t.accent.h + shift) % 360}${alpha === undefined ? "" : ` / ${alpha}`})`;
  const gold = (l: number, c: number, h: number) => `oklch(${n(l + t.gold.l)} ${n(c * t.gold.c)} ${n(h + t.gold.h)})`;
  const ruby500 = ruby(0.57, 0.2, 3);
  const ruby600 = ruby(0.49, 0.185, 2);
  const ruby700 = ruby(0.41, 0.155, 1);
  const ruby800 = ruby(0.33, 0.12);
  const sheen = ruby(0.8, 0.1, 0, 0.55);
  return {
    velvet950: velvet(0.145, 0.028),
    velvet900: velvet(0.185, 0.034),
    velvet850: velvet(0.225, 0.04),
    velvet700: velvet(0.34, 0.05),
    ruby500,
    ruby600,
    ruby700,
    ruby800,
    /** the lamp light at the top of every page */
    glow: ruby(0.3, 0.1, 0, 0.6),
    /** the main button: its own light ramp and dark lettering, or ruby with cream lettering */
    ctaTop: t.cta?.top ?? ruby500,
    ctaMid: t.cta?.mid ?? ruby600,
    ctaBottom: t.cta?.bottom ?? ruby700,
    ctaEdge: t.cta?.edge ?? ruby800,
    ctaSheen: t.cta?.sheen ?? sheen,
    ctaInk: t.cta?.ink ?? CREAM,
    mist: `oklch(0.8 0.025 ${t.mist})`,
    gold300: gold(0.9, 0.1, 92),
    gold400: gold(0.84, 0.135, 86),
    gold500: gold(0.75, 0.135, 78),
    gold600: gold(0.63, 0.12, 70),
    gold700: gold(0.5, 0.1, 65),
    goldInk: gold(0.25, 0.05, 55),
  };
}

/**
 * The back office's own colours under a theme, as CSS variables over globals.css. It stays a light working
 * screen: each colour keeps a fixed lightness, so lettering reads under every theme, and takes only its hue
 * and strength from the theme. Status and chart colours never change.
 */
export function adminThemeVars(id: ThemeId): Record<string, string> {
  const t = THEMES.find((x) => x.id === id) ?? THEMES[0];
  // A near-black or grey ground has no hue worth showing on a button: the actions' hue stands in.
  const coloured = t.velvet.c >= 0.6;
  const hue = coloured ? t.velvet.h : t.accent.h;
  const strength = coloured ? 1 : Math.min(1, Math.max(0.35, t.accent.c));
  const tint = Math.min(1, t.velvet.c);
  const grey = (l: number, c: number) => `oklch(${l} ${n(c * tint)} ${t.velvet.h})`;
  const brand = (l: number, c: number) => `oklch(${l} ${n(c * strength)} ${hue})`;
  return {
    "--color-canvas": grey(0.975, 0.004),
    "--color-panel": grey(0.955, 0.008),
    "--color-line": grey(0.915, 0.01),
    "--color-line-strong": grey(0.84, 0.014),
    "--color-stripe": grey(0.984, 0.003),
    "--color-row-hover": grey(0.966, 0.01),
    "--color-ink": grey(0.22, 0.03),
    "--color-ink-2": grey(0.44, 0.025),
    "--color-ink-3": grey(0.53, 0.02),
    "--color-on-deep-2": grey(0.82, 0.05),
    /** the side menu and the sign-in page: the theme's own ground */
    "--color-side": `oklch(${n(0.23 + t.velvet.l)} ${n(Math.min(0.11, 0.06 * t.velvet.c))} ${t.velvet.h})`,
    "--color-brand": brand(0.46, 0.19),
    "--color-brand-hover": brand(0.41, 0.18),
    "--color-brand-press": brand(0.37, 0.16),
    "--color-brand-soft": brand(0.955, 0.022),
    "--color-brand-soft-ink": brand(0.42, 0.17),
    "--color-brand-deep": brand(0.3, 0.12),
    "--art-h": String(hue),
  };
}
