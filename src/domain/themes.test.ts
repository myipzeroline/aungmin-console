import { describe, expect, test } from "vitest";
import { adminThemeVars, DEFAULT_THEME, isThemeId, THEME_GROUPS, THEMES, themeColors } from "./themes";

describe("the member site's colour themes", () => {
  test("The site's own looks come first (galaxy from the logo, the default, then midnight and silk), then the casino colours, then sport, casino, slots and Thai", () => {
    expect(THEMES.map((t) => t.id)).toEqual([
      "galaxy", "midnight", "silk",
      "ruby", "royal", "emerald", "sapphire", "onyx",
      "arena", "vegas", "ocean", "cyber", "temple",
      "classic", "champagne", "royalgold", "antique", "modern",
      "yellow", "pink", "lime", "blue", "gray",
    ]);
    expect(DEFAULT_THEME).toBe("galaxy");
  });

  test("the picker shows the house look on its own, then four groups of five: classic casino; sport, casino, slots and Thai; black and gold; vivid colours", () => {
    expect(THEME_GROUPS).toEqual(["house", "casino", "games", "blackgold", "vivid"]);
    expect(THEMES.filter((t) => t.group === "house").map((t) => t.id)).toEqual(["galaxy", "midnight", "silk"]);
    for (const g of THEME_GROUPS.filter((g) => g !== "house")) expect(THEMES.filter((t) => t.group === g)).toHaveLength(5);
  });

  test("galaxy previews with the logo's night violet, cyan selection and a gold main button with dark violet lettering", () => {
    const c = themeColors("galaxy");
    expect(c.velvet950).toBe("oklch(0.17 0.0434 292)");
    expect(c.ruby500).toBe("oklch(0.57 0.1 215)");
    expect(c.ctaMid).toBe("oklch(0.84 0.15 86)");
    expect(c.ctaInk).toBe("oklch(0.2 0.06 292)");
  });

  test("midnight previews with the member site's navy ground, green selection and an orange main button with navy lettering", () => {
    const c = themeColors("midnight");
    expect(c.velvet950).toBe("oklch(0.183 0.0308 263)");
    expect(c.ruby500).toBe("oklch(0.57 0.136 153)");
    expect(c.ctaMid).toBe("oklch(0.74 0.17 54)");
    expect(c.ctaInk).toBe("oklch(0.2 0.045 263)");
    expect(c.gold400).toBe("oklch(0.84 0.1458 86)");
  });

  test("silk previews with the member site's mulberry ground, jade second colour and a gold-thread main button with dark lettering", () => {
    const c = themeColors("silk");
    expect(c.velvet950).toBe("oklch(0.165 0.056 354)");
    expect(c.velvet900).toBe("oklch(0.205 0.068 354)");
    expect(c.ruby500).toBe("oklch(0.57 0.096 177)");
    expect(c.ctaMid).toBe("oklch(0.84 0.135 86)");
    expect(c.ctaInk).toBe("oklch(0.25 0.05 55)");
  });

  test("a theme from the old lottery site is not a theme any more", () => {
    expect(isThemeId("onyx")).toBe(true);
    expect(isThemeId("sunset")).toBe(false);
    expect(isThemeId(undefined)).toBe(false);
  });

  test("the house look previews with exactly the member site's own colours", () => {
    const c = themeColors("ruby");
    expect(c.velvet950).toBe("oklch(0.145 0.028 18)");
    expect(c.velvet900).toBe("oklch(0.185 0.034 18)");
    expect(c.ruby500).toBe("oklch(0.57 0.2 21)");
    expect(c.ruby800).toBe("oklch(0.33 0.12 18)");
    expect(c.mist).toBe("oklch(0.8 0.025 40)");
  });

  test("another theme moves the hues and chroma the way the member site's stylesheet does", () => {
    const c = themeColors("royal");
    expect(c.velvet950).toBe("oklch(0.145 0.0308 318)");
    expect(c.ruby500).toBe("oklch(0.57 0.19 333)");
    expect(themeColors("onyx").velvet950).toBe("oklch(0.145 0.0084 60)");
  });

  test("the new themes keep their buttons inside what a screen can show (turquoise needs the lightest touch)", () => {
    expect(themeColors("ocean").ruby500).toBe("oklch(0.57 0.09 199)");
    expect(themeColors("temple").ruby500).toBe("oklch(0.57 0.17 41)");
    expect(themeColors("vegas").ruby500).toBe("oklch(0.57 0.2 355)");
  });

  test("the house gold never moves; a black-and-gold theme brings its own black and its own gold", () => {
    expect(themeColors("ruby").gold400).toBe("oklch(0.84 0.135 86)");
    expect(themeColors("ocean").gold400).toBe("oklch(0.84 0.135 86)");
    const modern = themeColors("modern");
    expect(modern.velvet950).toBe("oklch(0.195 0.0112 261)");
    expect(modern.gold400).toBe("oklch(0.805 0.0864 86)");
  });

  test("arena previews with Kick789's navy ground, electric-blue actions and a flame-orange main button with navy lettering", () => {
    const c = themeColors("arena");
    expect(c.velvet950).toBe("oklch(0.145 0.0476 264)");
    expect(c.ruby500).toBe("oklch(0.57 0.2 261)");
    expect(c.ctaTop).toBe("oklch(0.84 0.13 76)");
    expect(c.ctaMid).toBe("oklch(0.75 0.165 58)");
    expect(c.ctaInk).toBe("oklch(0.22 0.06 262)");
  });

  test("yellow, lime and arena main buttons are light with dark lettering; the others keep cream lettering on their actions colour", () => {
    const yellow = themeColors("yellow");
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
    const v = adminThemeVars("emerald");
    for (const name of ["--color-side", "--color-brand", "--color-canvas", "--color-ink"]) expect(hue(v[name]), name).toBe(165);
    expect(v["--art-h"]).toBe("165");
  });

  test("a near-black theme takes its buttons' hue from its actions, not from the black", () => {
    expect(hue(adminThemeVars("onyx")["--color-brand"])).toBe(18);
    expect(hue(adminThemeVars("onyx")["--color-side"])).toBe(60);
    expect(hue(adminThemeVars("royalgold")["--color-brand"])).toBe(74);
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
