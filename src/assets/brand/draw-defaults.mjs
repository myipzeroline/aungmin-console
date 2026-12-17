/**
 * Draws the built-in brand pictures (what shows until staff upload their own): a ringed planet in the
 * galaxy theme's colours, with no lettering so it stays right whatever the site is named.
 * Usage, from the back office's folder: node src/assets/brand/draw-defaults.mjs [member site folder]
 */
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const sharp = createRequire(import.meta.url)("sharp");
const member = process.argv[2];

const lin = (id, stops, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`;
const rad = (id, stops, cx = 0.5, cy = 0.35, r = 0.8) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join("")}</radialGradient>`;

const DEFS =
  lin("gold", ["#ffe9a3", "#f6c245", "#c9861c"]) +
  lin("cyan", ["#8ff4ff", "#22c3e6"], 1, 0) +
  rad("night", ["#3b2373", "#241548", "#120a26"]);

/** A four-point spark centred on (x, y). */
const spark = (x, y, r, fill = "url(#gold)") => {
  const k = r * 0.16;
  return `<path fill="${fill}" d="M${x} ${y - r}C${x + k} ${y - k} ${x + k} ${y - k} ${x + r} ${y}C${x + k} ${y + k} ${x + k} ${y + k} ${x} ${y + r}C${x - k} ${y + k} ${x - k} ${y + k} ${x - r} ${y}C${x - k} ${y - k} ${x - k} ${y - k} ${x} ${y - r}Z"/>`;
};

/* The mark is drawn in a 512 box, centred on 256: a planet with an orbit. */
const orbit = (front, color, w, cap = "round") =>
  `<path transform="rotate(-22 256 256)" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="${cap}" d="M16 256A240 82 0 0 ${front ? 0 : 1} 496 256"/>`;
const mark =
    orbit(false, "url(#cyan)", 20) +
    `<circle cx="256" cy="256" r="172" fill="url(#gold)"/><circle cx="256" cy="256" r="146" fill="url(#night)"/>` +
    spark(256, 250, 112) +
    orbit(true, "#150d2e", 38, "butt") +
    orbit(true, "url(#cyan)", 20) +
  `<circle cx="446" cy="132" r="17" fill="url(#gold)"/>`;

/** The same in one colour, for the notification badge. */
const flat =
    orbit(false, "#fff", 30) +
    `<circle cx="256" cy="256" r="150" fill="none" stroke="#fff" stroke-width="40"/>` +
    spark(256, 256, 96, "#fff") +
    orbit(true, "#fff", 30);

/** The link preview, behind the mark. */
const share =
    `<rect width="1200" height="630" fill="url(#night)"/>` +
    [1, 2, 3].map((i) => `<ellipse cx="600" cy="315" rx="${250 + i * 150}" ry="${70 + i * 62}" transform="rotate(-22 600 315)" fill="none" stroke="#7a5cd6" stroke-opacity="${0.34 - i * 0.08}" stroke-width="2"/>`).join("") +
    spark(208, 150, 34) + spark(1008, 470, 24) + spark(948, 128, 14, "#8ff4ff") + spark(260, 500, 12, "#8ff4ff");

const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${DEFS}</defs>${body}</svg>`);
const scaled = (body, scale, cx = 256, cy = 256) => `<g transform="translate(${cx} ${cy}) scale(${scale}) translate(-256 -256)">${body}</g>`;
/** A square app icon on its own ground: `scale` leaves room for the phone's mask. */
const tile = (scale, rx = 0) => `<rect width="512" height="512" rx="${rx}" fill="url(#night)"/>` + scaled(mark, scale);

const png = (size, body) => sharp(svg(512, 512, body)).resize(size, size).png();
const logo = () => sharp(svg(512, 512, mark)).webp({ quality: 92, alphaQuality: 100 });
const icon = () => png(256, tile(0.86, 112));
const appleIcon = () => png(180, tile(0.8)).flatten({ background: "#120a26" });
const shareImage = () => sharp(svg(1200, 630, share + scaled(mark, 0.86, 600, 315))).jpeg({ quality: 88, progressive: true });

async function write(root, files) {
  for (const [file, image] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await image.toFile(path.join(root, file));
    console.log(path.join(root, file));
  }
}

await write(path.resolve(import.meta.dirname, "../../.."), {
  "src/assets/brand/default-logo.webp": logo(),
  "public/static/brand/icon.png": icon(),
  "public/static/brand/apple-icon.png": appleIcon(),
  "public/static/brand/share.jpg": shareImage(),
});

if (member) {
  await write(path.resolve(member), {
    "src/assets/brand/default-logo.webp": logo(),
    "public/brand/icon.png": png(96, tile(0.86, 112)),
    "public/brand/icon-192.png": png(192, tile(0.86, 112)),
    "public/brand/icon-512.png": png(512, tile(0.86, 112)),
    "public/brand/icon-maskable-512.png": png(512, tile(0.68)),
    "public/brand/apple-icon.png": appleIcon(),
    "public/brand/badge-96.png": png(96, flat),
    "public/brand/share.jpg": shareImage(),
  });
}
