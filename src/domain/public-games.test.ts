import { describe, expect, it } from "vitest";
import { publicImage } from "./public-games";

const SITE = "https://member.example/";
describe("publicImage", () => {
  it("keeps absolute https pictures", () => {
    expect(publicImage("https://cdn.example/a.png", SITE)).toBe("https://cdn.example/a.png");
  });
  it("puts uploads and bundled pictures on the member site", () => {
    expect(publicImage("logo-ab12.webp", SITE)).toBe("https://member.example/media/logo-ab12.webp");
    expect(publicImage("/games/fortune.webp", SITE)).toBe("https://member.example/games/fortune.webp");
  });
  it("is null without a picture, a site, or a valid reference", () => {
    expect(publicImage(null, SITE)).toBeNull();
    expect(publicImage("logo-ab12.webp", null)).toBeNull();
    expect(publicImage("../etc/passwd", SITE)).toBeNull();
  });
});
