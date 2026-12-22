/**
 * The member site's colour themes. The member site draws its velvet surfaces, ruby actions, grey text
 * and (for the black-and-gold family) its gold from a theme's numbers (its globals.css,
 * :root[data-theme]); the art never changes. These numbers mirror that file, so the back office's
 * previews show what members will see. Names live in the admin dictionary (shell.themes).
 *
 * velvet: hue, chroma multiplier and lightness lift of the surfaces; accent: hue and chroma multiplier of
 * the actions; gold: lightness shift, chroma multiplier and hue shift of the gold (the house gold: 0, 1, 0).
 */
const HOUSE_GOLD = { l: 0, c: 1, h: 0 } as const;

export const THEME_GROUPS = ["house", "casino", "games", "blackgold", "vivid"] as const;

/** A light main button with dark lettering, for a colour that only shines when light (yellow, lime, arena's flame). */
type Cta = { top: string; mid: string; bottom: string; edge: string; sheen: string; ink: string };
const YELLOW_CTA: Cta = {
  top: "oklch(0.905 0.17 98)",
  mid: "oklch(0.85 0.17 92)",
  bottom: "oklch(0.78 0.155 85)",
  edge: "oklch(0.66 0.135 75)",
  sheen: "oklch(0.98 0.06 100 / 0.7)",
  ink: "oklch(0.25 0.05 70)",
};
const LIME_CTA: Cta = {
  top: "oklch(0.9 0.22 127)",
  mid: "oklch(0.84 0.21 129)",
  bottom: "oklch(0.76 0.2 131)",
  edge: "oklch(0.62 0.17 133)",
  sheen: "oklch(0.97 0.08 125 / 0.7)",
  ink: "oklch(0.27 0.07 135)",
};
/** Galaxy's main button: the logo's gold with dark violet lettering. */
const LOGO_GOLD_CTA: Cta = {
  top: "oklch(0.92 0.1 95)",
  mid: "oklch(0.84 0.15 86)",
  bottom: "oklch(0.74 0.15 74)",
  edge: "oklch(0.6 0.13 64)",
  sheen: "oklch(0.97 0.05 95 / 0.7)",
  ink: "oklch(0.2 0.06 292)",
};
/** Midnight's main button: an orange gradient with navy lettering. */
const ORANGE_CTA: Cta = {
  top: "oklch(0.83 0.14 68)",
  mid: "oklch(0.74 0.17 54)",
  bottom: "oklch(0.67 0.2 40)",
  edge: "oklch(0.56 0.18 36)",
  sheen: "oklch(0.95 0.06 85 / 0.7)",
  ink: "oklch(0.2 0.045 263)",
};
/** Gold thread: the house gold as the main button, with dark lettering (silk). */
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
export type ThemeGroup = (typeof THEME_GROUPS)[number];

export const THEMES = [
  /** Galaxy (ม่วงกาแล็กซี), Genz789's house look from its logo: night violet, cyan for what is chosen, gold main buttons */
  { id: "galaxy", group: "house", velvet: { h: 292, c: 1.55, l: 0.025 }, accent: { h: 212, c: 0.5 }, gold: { l: 0, c: 1.08, h: 0 }, mist: 292, cta: LOGO_GOLD_CTA },
  /** Midnight (น้ำเงินเข้ม ปุ่มส้ม): near-black navy, green for what is chosen, orange main buttons, gold lines */
  { id: "midnight", group: "house", velvet: { h: 263, c: 1.1, l: 0.038 }, accent: { h: 150, c: 0.68 }, gold: { l: 0, c: 1.08, h: 0 }, mist: 255, cta: ORANGE_CTA },
  /** Silk (ไหมทอง): mulberry silk ground, jade silk second field, gold-thread main buttons */
  { id: "silk", group: "house", velvet: { h: 354, c: 2, l: 0.02 }, accent: { h: 174, c: 0.48 }, gold: HOUSE_GOLD, mist: 354, cta: GOLD_CTA },
  /** Ruby velvet: PussyMobi's look, the site this one was copied from */
  { id: "ruby", group: "casino", velvet: { h: 18, c: 1, l: 0 }, accent: { h: 18, c: 1 }, gold: HOUSE_GOLD, mist: 40 },
  /** Royal purple: plum velvet, magenta actions */
  { id: "royal", group: "casino", velvet: { h: 318, c: 1.1, l: 0 }, accent: { h: 330, c: 0.95 }, gold: HOUSE_GOLD, mist: 318 },
  /** Casino emerald: green felt, emerald actions */
  { id: "emerald", group: "casino", velvet: { h: 165, c: 1, l: 0 }, accent: { h: 156, c: 0.75 }, gold: HOUSE_GOLD, mist: 160 },
  /** Midnight sapphire: navy velvet, royal-blue actions */
  { id: "sapphire", group: "casino", velvet: { h: 262, c: 1.15, l: 0 }, accent: { h: 258, c: 0.9 }, gold: HOUSE_GOLD, mist: 255 },
  /** Onyx gold: warm black, ruby actions */
  { id: "onyx", group: "casino", velvet: { h: 60, c: 0.3, l: 0 }, accent: { h: 18, c: 1 }, gold: HOUSE_GOLD, mist: 70 },
  /** Sport: Kick789's night stadium (the house look), navy ground, electric-blue actions, flame-orange main buttons */
  { id: "arena", group: "games", velvet: { h: 264, c: 1.7, l: 0 }, accent: { h: 258, c: 1 }, gold: HOUSE_GOLD, mist: 255, cta: FLAME_CTA },
  /** Casino: Las Vegas neon, deep indigo with hot-pink actions */
  { id: "vegas", group: "games", velvet: { h: 292, c: 1.3, l: 0 }, accent: { h: 352, c: 1 }, gold: HOUSE_GOLD, mist: 292 },
  /** Slots: ocean jackpot (fish and sea games), deep sea with turquoise actions */
  { id: "ocean", group: "games", velvet: { h: 215, c: 1.2, l: 0 }, accent: { h: 196, c: 0.45 }, gold: HOUSE_GOLD, mist: 210 },
  /** Slots: cyber, blue-black with electric-violet actions */
  { id: "cyber", group: "games", velvet: { h: 268, c: 0.7, l: 0 }, accent: { h: 300, c: 1 }, gold: HOUSE_GOLD, mist: 268 },
  /** Thai: temple gold, temple-roof green with vermilion-orange actions */
  { id: "temple", group: "games", velvet: { h: 152, c: 1.05, l: 0 }, accent: { h: 38, c: 0.85 }, gold: HOUSE_GOLD, mist: 150 },
  /** Classic luxury: pure black #080808, classic gold #D4AF37 */
  { id: "classic", group: "blackgold", velvet: { h: 85, c: 0.05, l: -0.011 }, accent: { h: 72, c: 0.57 }, gold: { l: -0.0735, c: 1.03, h: 5 }, mist: 80 },
  /** Champagne gold: charcoal #181818, champagne gold #E6CE9E */
  { id: "champagne", group: "blackgold", velvet: { h: 85, c: 0.05, l: 0.064 }, accent: { h: 70, c: 0.35 }, gold: { l: 0.02, c: 0.51, h: -1.6 }, mist: 80 },
  /** Royal gold: deep black #0D0D0D, bright gold #FFC947 */
  { id: "royalgold", group: "blackgold", velvet: { h: 85, c: 0.05, l: 0.014 }, accent: { h: 74, c: 0.57 }, gold: { l: 0.022, c: 1.13, h: -0.6 }, mist: 80 },
  /** Antique gold: brown-black #171310, old gold #B68D40 */
  { id: "antique", group: "blackgold", velvet: { h: 59, c: 0.32, l: 0.0455 }, accent: { h: 62, c: 0.55 }, gold: { l: -0.173, c: 0.79, h: -5.2 }, mist: 60 },
  /** Modern black gold: blue-grey black #12151A, soft gold #D8BC7E */
  { id: "modern", group: "blackgold", velvet: { h: 261, c: 0.4, l: 0.05 }, accent: { h: 76, c: 0.4 }, gold: { l: -0.035, c: 0.64, h: 0 }, mist: 255 },
  /** Vivid yellow: warm black, golden-yellow gold, bright yellow main buttons */
  { id: "yellow", group: "vivid", velvet: { h: 85, c: 0.25, l: 0 }, accent: { h: 78, c: 0.55 }, gold: { l: 0.012, c: 1.12, h: 6 }, mist: 90, cta: YELLOW_CTA },
  /** Vivid pink: raspberry ground, hot-pink actions */
  { id: "pink", group: "vivid", velvet: { h: 350, c: 1.8, l: 0.02 }, accent: { h: 355, c: 1.05 }, gold: HOUSE_GOLD, mist: 350 },
  /** Vivid lime: deep green ground, green actions, bright lime main buttons */
  { id: "lime", group: "vivid", velvet: { h: 145, c: 1.5, l: 0.01 }, accent: { h: 140, c: 0.88 }, gold: HOUSE_GOLD, mist: 140, cta: LIME_CTA },
  /** Vivid blue: royal-blue ground, azure actions */
  { id: "blue", group: "vivid", velvet: { h: 262, c: 2, l: 0.02 }, accent: { h: 258, c: 1 }, gold: HOUSE_GOLD, mist: 255 },
  /** Vivid grey: slate ground, silver in place of gold, bright red actions */
  { id: "gray", group: "vivid", velvet: { h: 250, c: 0.15, l: 0.07 }, accent: { h: 25, c: 1.05 }, gold: { l: 0.02, c: 0.12, h: 164 }, mist: 250 },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export const DEFAULT_THEME: ThemeId = "galaxy";
export const isThemeId = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v);

/** The member site's cream lettering. */
const CREAM = "oklch(0.96 0.012 80)";

/** Four decimals at most, as the member site's stylesheet would compute them. */
const n = (v: number) => String(Math.round(v * 10_000) / 10_000);

/** The member site's colours under a theme (only those the back office's preview draws). */
/**
 * The painted icons and art follow the theme on the member site: one set per family of themes (its
 * src/lib/theme-art.ts holds the same map; change both together). The previews draw three of them from
 * public/static/theme-art/<family>.
 */
export const ART_FAMILIES = ["violet", "red", "pink", "green", "blue", "black"] as const;
export type ArtFamily = (typeof ART_FAMILIES)[number];
export const THEME_ART: Record<ThemeId, ArtFamily> = {
  galaxy: "violet",
  royal: "violet",
  vegas: "violet",
  cyber: "violet",
  ruby: "red",
  onyx: "red",
  silk: "red",
  gray: "red",
  pink: "pink",
  emerald: "green",
  temple: "green",
  lime: "green",
  midnight: "blue",
  sapphire: "blue",
  arena: "blue",
  ocean: "blue",
  blue: "blue",
  classic: "black",
  champagne: "black",
  royalgold: "black",
  antique: "black",
  modern: "black",
  yellow: "black",
};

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
