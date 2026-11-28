// Generates The Good Cart logo system as outlined SVGs (text converted to paths, so files render
// identically everywhere). Usage: npx tsx scripts/generate-brand.ts <SpectralSemiBold.ttf> <SpaceGrotesk-Medium.ttf>
import fs from "node:fs";
import path from "node:path";
import opentype from "opentype.js";

const [serifPath, sansPath] = process.argv.slice(2);
const load = (p: string) => { const b = fs.readFileSync(p); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const serif = load(serifPath);
const sans = load(sansPath);
const OUT = path.join(process.cwd(), "public/brand");
fs.mkdirSync(OUT, { recursive: true });

export const C = { deepForest: "#1F3329", forest: "#2E4A3D", brass: "#B08D57", paper: "#ECE7DC", sage: "#6E7A72", ink: "#111111", white: "#FFFFFF" };
const WORDMARK = "The Good Cart";
const SUBLINE = "SHOP SMARTER · SAVE WELL";

/** The mark, on a 64-unit grid: a fine-line cart carrying one ring with a brass center (the "good find"). */
function mark(x: number, y: number, size: number, stroke: string, dot: string, weight = 2.4) {
  const s = size / 64;
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${stroke}" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round">
    <path d="M5 13.5H12.5L19.6 42H49.6L56 19.5H14.1"/>
    <circle cx="24" cy="50.5" r="3"/><circle cx="45.5" cy="50.5" r="3"/>
    <circle cx="35" cy="30.75" r="6.6"/>
    <circle cx="35" cy="30.75" r="2.5" fill="${dot}" stroke="none"/>
  </g>`;
}

function textPath(font: opentype.Font, text: string, x: number, baseline: number, size: number, tracking = 0) {
  if (!tracking) {
    const p = font.getPath(text, x, baseline, size, { kerning: true });
    return { d: p.toPathData(2), width: font.getAdvanceWidth(text, size, { kerning: true }) };
  }
  let cx = x; const parts: string[] = [];
  for (const ch of text) {
    parts.push(font.getPath(ch, cx, baseline, size).toPathData(2));
    cx += font.getAdvanceWidth(ch, size) + tracking * size;
  }
  return { d: parts.join(" "), width: cx - x - tracking * size };
}

type Palette = { mark: string; dot: string; word: string; rule: string; sub: string };
const PALETTES: Record<string, Palette> = {
  primary: { mark: C.forest, dot: C.brass, word: C.deepForest, rule: C.brass, sub: C.sage },
  reversed: { mark: C.paper, dot: C.brass, word: C.paper, rule: C.brass, sub: "#B9C2B9" },
  monoDark: { mark: C.ink, dot: C.ink, word: C.ink, rule: C.ink, sub: C.ink },
  monoLight: { mark: C.white, dot: C.white, word: C.white, rule: C.white, sub: C.white },
};

function horizontal(p: Palette, sub = SUBLINE, bg?: string) {
  const markSize = 92, gap = 18, pad = bg ? 28 : 2;
  const word = textPath(serif, WORDMARK, 0, 0, 44);
  const subT = textPath(sans, sub, 0, 0, 10.5, 0.42);
  const tx = pad + markSize + gap;
  const w = Math.ceil(tx + Math.max(word.width, subT.width) + pad);
  const h = 96 + pad * 2 - 4;
  const wordP = textPath(serif, WORDMARK, tx, pad + 46, 44);
  const subP = textPath(sans, sub, tx + 1, pad + 82, 10.5, 0.42);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="The Good Cart">
  <title>The Good Cart</title>${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ""}
  ${mark(pad, pad - 6, markSize, p.mark, p.dot, 2.2)}
  <path d="${wordP.d}" fill="${p.word}"/>
  <rect x="${tx}" y="${pad + 59}" width="${Math.ceil(word.width)}" height="2" fill="${p.rule}"/>
  <path d="${subP.d}" fill="${p.sub}"/>
</svg>`;
}

function stacked(p: Palette, bg?: string) {
  const word = textPath(serif, WORDMARK, 0, 0, 40);
  const sub = textPath(sans, SUBLINE, 0, 0, 9.5, 0.42);
  const w = Math.ceil(Math.max(word.width, sub.width) + 48);
  const cx = w / 2;
  const markSize = 84;
  const wordP = textPath(serif, WORDMARK, cx - word.width / 2, 148, 40);
  const subP = textPath(sans, SUBLINE, cx - sub.width / 2, 192, 9.5, 0.42);
  const ruleW = Math.ceil(word.width * 0.62);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 212" width="${w}" height="212" role="img" aria-label="The Good Cart">
  <title>The Good Cart</title>${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ""}
  ${mark(cx - markSize / 2, 14, markSize, p.mark, p.dot)}
  <path d="${wordP.d}" fill="${p.word}"/>
  <rect x="${cx - ruleW / 2}" y="164" width="${ruleW}" height="2" fill="${p.rule}"/>
  <path d="${subP.d}" fill="${p.sub}"/>
</svg>`;
}

const iconSvg = (size: number, opts: { bg: string; stroke: string; dot: string; radius: number; weight: number; inset: number }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="The Good Cart">
  <title>The Good Cart</title><rect width="${size}" height="${size}" rx="${opts.radius}" fill="${opts.bg}"/>
  ${mark(opts.inset, opts.inset * 1.02, size - opts.inset * 2, opts.stroke, opts.dot, opts.weight)}
</svg>`;

const files: Record<string, string> = {
  "logo-horizontal.svg": horizontal(PALETTES.primary),
  "logo-horizontal-reversed.svg": horizontal(PALETTES.reversed),
  "logo-horizontal-mono-black.svg": horizontal(PALETTES.monoDark),
  "logo-horizontal-mono-white.svg": horizontal(PALETTES.monoLight),
  "logo-stacked.svg": stacked(PALETTES.primary),
  "logo-stacked-reversed.svg": stacked(PALETTES.reversed),
  "logo-stacked-mono-black.svg": stacked(PALETTES.monoDark),
  "mark.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="The Good Cart"><title>The Good Cart</title>${mark(0, 0, 64, C.forest, C.brass)}</svg>`,
  "mark-reversed.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="The Good Cart"><title>The Good Cart</title>${mark(0, 0, 64, C.paper, C.brass)}</svg>`,
  "mark-mono-black.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="The Good Cart"><title>The Good Cart</title>${mark(0, 0, 64, C.ink, C.ink)}</svg>`,
  "favicon.svg": iconSvg(64, { bg: C.deepForest, stroke: C.paper, dot: C.brass, radius: 14, weight: 5.4, inset: 3 }),
  "app-icon.svg": iconSvg(512, { bg: C.deepForest, stroke: C.paper, dot: C.brass, radius: 112, weight: 2.6, inset: 96 }),
  "social-avatar.svg": iconSvg(800, { bg: C.deepForest, stroke: C.paper, dot: C.brass, radius: 0, weight: 2.3, inset: 190 }),
  "newsletter-logo.svg": horizontal(PALETTES.reversed, "THE WEEKLY CART · NEWSLETTER"),
};

for (const [name, svg] of Object.entries(files)) fs.writeFileSync(path.join(OUT, name), svg.replace(/\n\s*/g, "\n"));
// Also feed the Next.js app icon (served as /icon.svg + favicon link)
fs.writeFileSync(path.join(process.cwd(), "src/app/icon.svg"), files["favicon.svg"]);
console.log(`Wrote ${Object.keys(files).length} brand files to public/brand`);
