/**
 * Makes AungMin's built-in brand pictures (what shows until staff upload their own, and what the install bar,
 * the push panel and phones' notification badge always show) from the logo, aungmin-logo.jpg beside this file:
 * the crowned tiger's head on the logo's night as the icon, the whole logo on that night as the link preview,
 * and the crown the tiger wears, in white, as the badge. With --uploads it also writes what goes on the
 * branding page: the logo lifted off its black ground (its glow kept soft), the icon and the link preview.
 * Usage, from the back office's folder:
 *   node src/assets/brand/make-defaults.mjs [member site folder] [--uploads <folder>]
 */
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const sharp = createRequire(import.meta.url)("sharp");
const args = process.argv.slice(2);
const uploadsAt = args.indexOf("--uploads");
const uploads = uploadsAt >= 0 ? args[uploadsAt + 1] : null;
const member = args.find((a, i) => !a.startsWith("--") && i !== uploadsAt + 1) ?? null;
const SOURCE = path.join(import.meta.dirname, "aungmin-logo.jpg");

/**
 * The logo without its black ground, as RGBA. Brightness becomes opacity, so the neon glow fades as it did on
 * black; the art itself stays solid, including its dark parts (stripes, outlines) when the art rings them.
 */
async function liftOffBlack(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const N = W * H;
  const BLACK = 14; // the JPEG's noise on the ground
  const SOLID = 96; // brighter than this is art
  const RIM = 170; // a dark patch ringed this bright is a hole in the art, not ground
  const HOLE_MAX = 2500; // larger dark patches are ground the glow arcs enclose
  const m = new Uint8Array(N);
  for (let p = 0; p < N; p++) m[p] = Math.max(data[p * 3], data[p * 3 + 1], data[p * 3 + 2]);
  const ground = new Uint8Array(N);
  const seen = new Uint8Array(N);
  const queue = new Int32Array(N);
  for (let s = 0; s < N; s++) {
    if (seen[s] || m[s] >= SOLID) continue;
    let head = 0;
    let tail = 0;
    let border = false;
    let rimSum = 0;
    let rimN = 0;
    queue[tail++] = s;
    seen[s] = 1;
    while (head < tail) {
      const p = queue[head++];
      const x = p % W;
      const y = (p / W) | 0;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) border = true;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) {
        if (q < 0) continue;
        if (m[q] >= SOLID) {
          rimSum += m[q];
          rimN++;
        } else if (!seen[q]) {
          seen[q] = 1;
          queue[tail++] = q;
        }
      }
    }
    const hole = !border && tail <= HOLE_MAX && rimN > 0 && rimSum / rimN >= RIM;
    if (!hole) for (let i = 0; i < tail; i++) ground[queue[i]] = 1;
  }
  const solid = Buffer.alloc(N);
  for (let p = 0; p < N; p++) solid[p] = ground[p] ? 0 : 255;
  // One channel in, one channel out: sharp's blur would otherwise hand back three.
  const feathered = await sharp(solid, { raw: { width: W, height: H, channels: 1 } }).blur(1.2).extractChannel(0).raw().toBuffer();
  const out = Buffer.alloc(N * 4);
  for (let p = 0; p < N; p++) {
    const a = Math.max(Math.max(0, Math.min(1, (m[p] - BLACK) / (255 - BLACK))), feathered[p] / 255);
    for (let c = 0; c < 3; c++) out[p * 4 + c] = a > 0 ? Math.min(255, Math.round(Math.max(0, data[p * 3 + c] - BLACK * (1 - a)) / a)) : 0;
    out[p * 4 + 3] = Math.round(a * 255);
  }
  const png = await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  return sharp(png).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 6 }).png().toBuffer();
}

/** The logo's night: black lit from behind in its magenta. */
const night = (w, h, cx, cy, r, glowR, glow) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs>
      <radialGradient id="g" cx="${cx}" cy="${cy}" r="${r}" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#5c1046"/><stop offset="0.45" stop-color="#2c0821"/><stop offset="1" stop-color="#0d0309"/>
      </radialGradient>
      <radialGradient id="l" cx="${cx}" cy="${cy}" r="${glowR}" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#ff3aa8" stop-opacity="${glow}"/><stop offset="1" stop-color="#ff3aa8" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#g)"/><rect width="${w}" height="${h}" fill="url(#l)"/>
  </svg>`);

/** The crowned head out of the lifted logo (which has 3 rows less at the top than the original), faded below the chin. */
async function head(cut) {
  const box = { left: 62, top: 0, width: 306, height: 262 };
  const { data, info } = await sharp(cut).extract(box).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let k = 1;
      if (y > 200) k *= Math.max(0, 1 - (y - 200) / 46); // the chest, the thumb and the cape fade out
      const side = Math.min(x, w - 1 - x);
      if (side < 22) k *= (side / 22) ** 1.5; // the crop's sides fade instead of cutting the glow
      const sx = x + box.left;
      const sy = y + box.top + 3;
      if (sy > 205) k *= Math.max(0, Math.min(1, (352 - (sy - 222) * 0.55 - sx) / 6)); // the wordmark's "A" stays out
      data[(y * w + x) * 4 + 3] = Math.round(data[(y * w + x) * 4 + 3] * k);
    }
  }
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

/** The icon, full bleed: the head taking `scale` of the width on the night. */
async function tile(headPng, S, scale) {
  const { width: w, height: h } = await sharp(headPng).metadata();
  const hw = Math.round(S * scale);
  const hh = Math.round(h * (hw / w));
  const sized = await sharp(headPng).resize(hw, hh).png().toBuffer();
  const ground = await sharp(night(S, S, S / 2, S * 0.44, S * 0.62, S * 0.34, 0.38)).png().toBuffer();
  return sharp(ground)
    .composite([{ input: sized, left: Math.round((S - hw) / 2), top: Math.round((S - hh) / 2 - S * 0.015) }])
    .flatten({ background: "#0d0309" })
    .png()
    .toBuffer();
}

/** Rounded corners (transparent outside), as the built-in app icons have them. */
const rounded = async (png, S, radius = 0.219) =>
  sharp(png)
    .composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" rx="${S * radius}" fill="#fff"/></svg>`), blend: "dest-in" }])
    .png()
    .toBuffer();

/** The link preview: the whole logo on the night. */
async function shareImage(cut) {
  const logo = await sharp(cut).resize({ width: 1080 }).png().toBuffer();
  const { height } = await sharp(logo).metadata();
  return sharp(night(1200, 630, 600, 300, 760, 420, 0.22))
    .composite([{ input: logo, left: 60, top: Math.round((630 - height) / 2) }])
    .flatten({ background: "#0b0208" });
}

/** Android's notification badge, drawn from the alpha alone: the tiger's crown in white, its gem cut out. */
const badge = () =>
  sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
      <mask id="gem"><rect width="96" height="96" fill="#fff"/><path d="M48 44 L56 54 L48 64 L40 54 Z" fill="#000"/></mask>
      <g fill="#fff" mask="url(#gem)">
        <path d="M14 70 L8 30 L28 46 L48 18 L68 46 L88 30 L82 70 Z"/>
        <rect x="14" y="74" width="68" height="9" rx="3"/>
        <circle cx="8" cy="27" r="5"/><circle cx="48" cy="14" r="5.5"/><circle cx="88" cy="27" r="5"/>
      </g>
    </svg>`),
  ).png();

async function write(root, files) {
  for (const [file, image] of Object.entries(files)) {
    const target = path.join(root, file);
    await mkdir(path.dirname(target), { recursive: true });
    await (Buffer.isBuffer(image) ? sharp(image) : image).toFile(target);
    console.log(target);
  }
}

const cut = await liftOffBlack(SOURCE);
const crowned = await head(cut);
const full = await tile(crowned, 512, 0.92);
const maskable = await tile(crowned, 512, 0.7);
const roundedIcon = await rounded(full, 512);
const at = (size) => sharp(roundedIcon).resize(size, size).png();
const apple = () => sharp(full).resize(180, 180).png();
const share = async () => (await shareImage(cut)).jpeg({ quality: 88, progressive: true, mozjpeg: true });

await write(path.resolve(import.meta.dirname, "../../.."), {
  "src/assets/brand/default-logo.webp": sharp(roundedIcon).webp({ quality: 90, alphaQuality: 100 }),
  "public/static/brand/icon.png": at(256),
  "public/static/brand/apple-icon.png": apple(),
  "public/static/brand/share.jpg": await share(),
});

if (member) {
  await write(path.resolve(member), {
    "src/assets/brand/default-logo.webp": sharp(roundedIcon).webp({ quality: 90, alphaQuality: 100 }),
    "public/brand/icon.png": at(96),
    "public/brand/icon-192.png": at(192),
    "public/brand/icon-512.png": at(512),
    "public/brand/icon-maskable-512.png": sharp(maskable).png(),
    "public/brand/apple-icon.png": apple(),
    "public/brand/badge-96.png": badge(),
    "public/brand/share.jpg": await share(),
  });
}

if (uploads) {
  await write(path.resolve(uploads), {
    "logo.png": sharp(cut).png(),
    "icon.png": sharp(full).png(),
    "share.png": (await shareImage(cut)).png(),
  });
}
