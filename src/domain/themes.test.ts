import { describe, expect, test } from "vitest";
import { SEASON_THEMES } from "./seasons";
import { adminThemeVars, DEFAULT_THEME, isMainThemeId, isThemeId, mainThemeOf, RETIRED_THEMES, THEME_ART, THEME_GROUPS, THEMES, themeColors } from "./themes";

describe("the member site's colour themes", () => {
  test("seventeen main themes that look clearly apart, the house look first, then each holiday's two looks", () => {
    expect(THEMES.map((t) => t.id)).toEqual([
      ...["tiger", "galaxy", "aurora", "space", "twilight", "ruby", "vegas", "yellow", "classic", "arena", "ocean", "cyber", "temple", "modern", "pink", "platinum", "rosegold"],
      ...["christmas", "frost", "newyear", "gala"],
    ]);
    expect(DEFAULT_THEME).toBe("tiger");
  });

  test("the picker shows the house look, casino, sport sea slots and Thai, style, then the holidays", () => {
    expect(THEME_GROUPS).toEqual(["house", "casino", "games", "style", "festive"]);
    const of = (g: string) => THEMES.filter((t) => t.group === g).map((t) => t.id);
    expect(of("house")).toEqual(["tiger", "galaxy", "aurora", "space", "twilight"]);
    expect(of("casino")).toEqual(["ruby", "vegas", "yellow", "classic"]);
    expect(of("games")).toEqual(["arena", "ocean", "cyber", "temple"]);
    expect(of("style")).toEqual(["modern", "pink", "platinum", "rosegold"]);
    expect(of("festive")).toEqual(["christmas", "frost", "newyear", "gala"]);
  });

  test("a holiday's look is a theme but never the site's main one: it shows by date", () => {
    expect(isThemeId("christmas")).toBe(true);
    for (const id of ["christmas", "frost", "newyear", "gala"]) expect(isMainThemeId(id), id).toBe(false);
    // the holiday themes are exactly the holidays' looks
    const festive = THEMES.filter((t) => t.group === "festive").map((t) => t.id);
    expect([...festive].sort()).toEqual(Object.values(SEASON_THEMES).flat().sort());
    expect(isMainThemeId("ocean")).toBe(true);
    expect(isThemeId("sunset")).toBe(false);
    expect(isThemeId(undefined)).toBe(false);
  });

  test("a site still set to a retired theme shows the nearest one kept", () => {
    expect(mainThemeOf("midnight")).toBe("arena");
    expect(mainThemeOf("silk")).toBe("ruby");
    expect(mainThemeOf("royal")).toBe("vegas");
    expect(mainThemeOf("emerald")).toBe("temple");
    expect(mainThemeOf("royalgold")).toBe("classic");
    expect(mainThemeOf("gray")).toBe("modern");
    for (const kept of Object.values(RETIRED_THEMES)) expect(isMainThemeId(kept), kept).toBe(true);
    expect(mainThemeOf("christmas")).toBe("tiger");
    expect(mainThemeOf("gala")).toBe("tiger");
    expect(mainThemeOf(undefined)).toBe("tiger");
  });

  test("each theme has a family of painted art; the holidays' looks each their own", () => {
    for (const { id } of THEMES) expect(THEME_ART[id], id).toBeTruthy();
    expect(THEME_ART.christmas).toBe("red");
    expect(THEME_ART.frost).toBe("blue");
    expect(THEME_ART.newyear).toBe("black");
    expect(THEME_ART.gala).toBe("red");
    expect(THEME_ART.vegas).toBe("pink");
    expect(THEME_ART.tiger).toBe("pink");
    expect(THEME_ART.aurora).toBe("green");
    expect(THEME_ART.platinum).toBe("black");
  });

  test("the royal tiger previews with the AungMin logo's night, hot-pink selection and its gold main button lettered in dark magenta", () => {
    const c = themeColors("tiger");
    expect(c.velvet950).toBe("oklch(0.145 0.0364 338)");
    expect(c.ruby500).toBe("oklch(0.57 0.224 353)");
    expect(c.gold400).toBe("oklch(0.84 0.1553 86)");
    expect(c.ctaMid).toBe("oklch(0.84 0.15 86)");
    expect(c.ctaInk).toBe("oklch(0.2 0.07 340)");
    // and the back office takes the logo's magenta for its buttons and side menu
    const admin = adminThemeVars("tiger");
    expect(admin["--color-brand"]).toBe("oklch(0.46 0.19 338)");
    expect(admin["--color-side"]).toBe("oklch(0.23 0.078 338)");
  });

  test("galaxy previews with the logo's night violet, cyan selection and a gold main button with dark violet lettering", () => {
    const c = themeColors("galaxy");
    expect(c.velvet950).toBe("oklch(0.17 0.0434 292)");
    expect(c.ruby500).toBe("oklch(0.57 0.1 215)");
    expect(c.ctaMid).toBe("oklch(0.84 0.15 86)");
    expect(c.ctaInk).toBe("oklch(0.2 0.06 292)");
  });

  test("the house look previews with exactly the member site's own colours", () => {
    const c = themeColors("ruby");
    expect(c.velvet950).toBe("oklch(0.145 0.028 18)");
    expect(c.velvet900).toBe("oklch(0.185 0.034 18)");
    expect(c.ruby500).toBe("oklch(0.57 0.2 21)");
    expect(c.ruby800).toBe("oklch(0.33 0.12 18)");
    expect(c.mist).toBe("oklch(0.8 0.025 40)");
  });

  test("neon Vegas: a magenta-black ground, hot-pink selection and a neon-cyan main button with dark lettering", () => {
    const c = themeColors("vegas");
    expect(c.velvet950).toBe("oklch(0.145 0.035 325)");
    expect(c.ruby500).toBe("oklch(0.57 0.2 355)");
    expect(c.ctaMid).toBe("oklch(0.82 0.13 198)");
    expect(c.ctaInk).toBe("oklch(0.22 0.06 325)");
  });

  test("Christmas: a pine-green ground with cranberry-red actions and main buttons in cream lettering", () => {
    const c = themeColors("christmas");
    expect(c.velvet950).toBe("oklch(0.14 0.0336 168)");
    expect(c.ruby500).toBe("oklch(0.57 0.21 25)");
    expect(c.ctaTop).toBe(c.ruby500);
    expect(c.ctaInk).toBe("oklch(0.96 0.012 80)");
  });

  test("the New Year: a midnight navy-black ground, champagne gold and a gold main button with dark lettering", () => {
    const c = themeColors("newyear");
    expect(c.velvet950).toBe("oklch(0.137 0.0154 268)");
    expect(c.gold400).toBe("oklch(0.86 0.1148 84)");
    expect(c.ctaMid).toBe("oklch(0.84 0.135 86)");
    expect(c.ctaInk).toBe("oklch(0.25 0.05 55)");
  });

  test("aurora: a deep-teal polar night, emerald for what is chosen, and the logo's gold button lettered in teal", () => {
    const c = themeColors("aurora");
    expect(c.velvet950).toBe("oklch(0.145 0.0308 198)");
    expect(c.ruby500).toBe("oklch(0.57 0.12 161)");
    expect(c.ctaMid).toBe(themeColors("galaxy").ctaMid);
    expect(c.ctaInk).toBe("oklch(0.2 0.05 200)");
  });

  test("deep space is nearly black with azure for what is chosen; twilight a dusk purple with sunset amber", () => {
    expect(themeColors("space").velvet950).toBe("oklch(0.133 0.0084 255)");
    expect(themeColors("space").ruby500).toBe("oklch(0.57 0.124 243)");
    expect(themeColors("twilight").velvet950).toBe("oklch(0.155 0.0294 305)");
    expect(themeColors("twilight").ruby500).toBe("oklch(0.57 0.136 55)");
  });

  test("platinum turns every gold to silver and its main button to polished silver with dark lettering", () => {
    const c = themeColors("platinum");
    expect(c.velvet950).toBe("oklch(0.157 0.0028 255)");
    expect(c.gold400).toBe("oklch(0.87 0.0108 250)");
    expect(c.ctaTop).toBe("oklch(0.95 0.004 250)");
    expect(c.ctaInk).toBe("oklch(0.22 0.01 255)");
  });

  test("rose gold: a mocha ground with a blush, rose for what is chosen, the gold turned rose gold", () => {
    const c = themeColors("rosegold");
    expect(c.velvet950).toBe("oklch(0.157 0.0162 28)");
    expect(c.ruby500).toBe("oklch(0.57 0.12 13)");
    expect(c.gold400).toBe("oklch(0.82 0.0891 54)");
    expect(c.ctaInk).toBe("oklch(0.25 0.045 20)");
  });

  test("silver Christmas keeps pine Christmas's red main button, on an ice-blue night with silver for gold", () => {
    const c = themeColors("frost");
    expect(c.velvet950).toBe("oklch(0.145 0.0364 248)");
    expect(c.ctaTop).toBe(themeColors("christmas").ruby500);
    expect(c.ctaInk).toBe("oklch(0.96 0.012 80)");
    expect(c.gold400).toBe("oklch(0.87 0.0162 236)");
  });

  test("the gala New Year: a copper ballroom, teal for what is chosen, a rich gold and gold main buttons", () => {
    const c = themeColors("gala");
    expect(c.velvet950).toBe("oklch(0.145 0.0266 45)");
    expect(c.ruby500).toBe("oklch(0.57 0.1 191)");
    expect(c.gold400).toBe("oklch(0.855 0.1418 86)");
    expect(c.ctaMid).toBe(themeColors("newyear").ctaMid);
  });

  test("the themes keep their buttons inside what a screen can show (turquoise needs the lightest touch)", () => {
    expect(themeColors("ocean").ruby500).toBe("oklch(0.57 0.09 199)");
    expect(themeColors("temple").ruby500).toBe("oklch(0.57 0.17 41)");
  });

  test("the house gold never moves; a black-and-gold theme brings its own black and its own gold", () => {
    expect(themeColors("ruby").gold400).toBe("oklch(0.84 0.135 86)");
    expect(themeColors("ocean").gold400).toBe("oklch(0.84 0.135 86)");
    const modern = themeColors("modern");
    expect(modern.velvet950).toBe("oklch(0.195 0.0112 261)");
    expect(modern.gold400).toBe("oklch(0.805 0.0864 86)");
  });

  test("the stadium previews with Kick789's navy ground, electric-blue actions and a flame-orange main button with navy lettering", () => {
    const c = themeColors("arena");
    expect(c.velvet950).toBe("oklch(0.145 0.0476 264)");
    expect(c.ruby500).toBe("oklch(0.57 0.2 261)");
    expect(c.ctaTop).toBe("oklch(0.84 0.13 76)");
    expect(c.ctaMid).toBe("oklch(0.75 0.165 58)");
    expect(c.ctaInk).toBe("oklch(0.22 0.06 262)");
  });

  test("jackpot gold's main button is light with dark lettering on an amber-brown ground; sakura keeps cream lettering on its pink", () => {
    const yellow = themeColors("yellow");
    expect(yellow.velvet950).toBe("oklch(0.153 0.0168 70)");
    expect(yellow.ctaTop).toBe("oklch(0.905 0.17 98)");
    expect(yellow.ctaInk).toBe("oklch(0.25 0.05 70)");
    const pink = themeColors("pink");
    expect(pink.ctaTop).toBe(pink.ruby500);
    expect(pink.ctaInk).toBe("oklch(0.96 0.012 80)");
  });
});

describe("the back office's colours under a theme", () => {
  const hue = (css: string) => Number(css.split(" ")[2].replace(")", ""));
  const lightness = (css: string) => Number(css.slice(6).split(" ")[0]);

  test("a coloured theme gives its ground's hue to the side menu, the buttons and the greys", () => {
    const v = adminThemeVars("temple");
    for (const name of ["--color-side", "--color-brand", "--color-canvas", "--color-ink"]) expect(hue(v[name]), name).toBe(152);
    expect(v["--art-h"]).toBe("152");
  });

  test("a near-black theme takes its buttons' hue from its actions, not from the black", () => {
    expect(hue(adminThemeVars("classic")["--color-brand"])).toBe(72);
    expect(hue(adminThemeVars("classic")["--color-side"])).toBe(85);
    expect(hue(adminThemeVars("modern")["--color-brand"])).toBe(76);
    expect(hue(adminThemeVars("newyear")["--color-brand"])).toBe(270);
    expect(hue(adminThemeVars("platinum")["--color-brand"])).toBe(250);
    expect(hue(adminThemeVars("rosegold")["--color-brand"])).toBe(10);
  });

  test("every theme keeps buttons and the side menu dark enough for white lettering, and the page light", () => {
    for (const { id } of THEMES) {
      const v = adminThemeVars(id);
      expect(lightness(v["--color-brand"]), id).toBe(0.46);
      expect(lightness(v["--color-side"]), id).toBeLessThanOrEqual(0.31);
      expect(lightness(v["--color-canvas"]), id).toBe(0.975);
    }
  });
});
