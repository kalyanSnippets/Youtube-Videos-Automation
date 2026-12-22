import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import { parse as parseFont, type Font } from "opentype.js";

/**
 * Builds the final thumbnail / cover in the style of the top AI creators (Kalyan's style board), from
 * layers, so his face is never redrawn by AI:
 *   1. the background: a dark cinematic scene with glossy 3D icons of the tools (made by the image AI,
 *      or a frame from the video when the AI fails), colour-graded with a vignette,
 *   2. a giant word ("MASTER", "SOCIAL MEDIA") that sits BEHIND his head,
 *   3. his REAL photo, cut out in the browser (Settings → face photos), with a soft shadow and a rim glow
 *      in the accent colour so it sits in the scene,
 *   4. the hook text / a small slanted tag ("WHO WINS?", "FULL TUTORIAL") and an optional hand-drawn arrow,
 *      drawn from a real font so it's always spelled right.
 */

export type Layout = "face-right" | "face-left" | "face-center";

export interface ArtInput {
  kind: "thumbnail" | "cover";
  /** data: URL of the background picture (any size; it's cropped to fill). */
  background: string;
  /** Darken + blur the background (used when it's a raw video frame, not designed art). */
  softenBackground?: boolean;
  /** data: URL of a PNG/WEBP with a transparent background (the cut-out). Null = no face. */
  face: string | null;
  layout: Layout;
  /** 1-2 giant words behind the head (centre layout), e.g. "MASTER". */
  bigWord?: string | null;
  /** The hook next to the face (side layouts): 2-5 words. */
  text?: string | null;
  /** One word of `text` drawn in the accent colour. */
  highlight?: string | null;
  /** A small slanted label: "WHO WINS?", "FULL TUTORIAL", "THE TRUTH". */
  tag?: string | null;
  /** A hand-drawn arrow from the words towards the subject. */
  arrow?: boolean;
  /** "#RRGGBB": highlight word, tag bar and rim light. */
  accent?: string | null;
  /** Glossy 3D logo icons (PNG buffers) placed around him (composite mode only). */
  icons?: Buffer[];
  /** Scene mode: the background is a finished AI scene with Kalyan in it; only the words go on, in `textArea`. */
  scene?: boolean;
  textArea?: "top" | "left" | "right";
  /**
   * REAL PROOF: a real frame of the video (data: URL), shown as a tilted screenshot card under the words on the text
   * side (thumbnails with a side layout). Never redrawn by the AI.
   */
  proof?: string | null;
}

/** A real frame as a screenshot card: white border, rounded corners, shadow, slightly tilted. */
async function proofLayer(dataUrl: string, box: { x: number; y: number; w: number; h: number }, w: number, h: number, tilt: number): Promise<OverlayOptions | null> {
  const img = sharp(fromDataUrl(dataUrl));
  const m = await img.metadata();
  if (!m.width || !m.height) return null;
  const border = Math.round(Math.min(box.w, box.h) * 0.025);
  // Fit inside the box (tall frames stay tall), leaving room for the border.
  const scale = Math.min((box.w - border * 2) / m.width, (box.h - border * 2) / m.height);
  const iw = Math.max(1, Math.round(m.width * scale));
  const ih = Math.max(1, Math.round(m.height * scale));
  const cw = iw + border * 2;
  const ch = ih + border * 2;
  const r = Math.round(border * 1.6);
  const inner = await img.resize(iw, ih).png().toBuffer();
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${iw}" height="${ih}"><rect width="${iw}" height="${ih}" rx="${Math.round(r * 0.6)}"/></svg>`);
  const rounded = await sharp(inner).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  const card = await sharp({ create: { width: cw, height: ch, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([
      { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}"><rect width="${cw}" height="${ch}" rx="${r}" fill="#ffffff"/></svg>`), left: 0, top: 0 },
      { input: rounded, left: border, top: border },
    ])
    .png()
    .toBuffer();
  const pad = Math.round(Math.max(cw, ch) * 0.12);
  const shadow = await sharp({ create: { width: cw + pad * 2, height: ch + pad * 2, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}"><rect width="${cw}" height="${ch}" rx="${r}" fill="rgba(0,0,0,0.65)"/></svg>`), left: pad, top: pad + Math.round(border * 1.5) }])
    .blur(Math.max(1, pad / 3))
    .png()
    .toBuffer();
  const withShadow = await sharp(shadow).composite([{ input: card, left: pad, top: pad }]).png().toBuffer();
  const rotated = await sharp(withShadow).rotate(tilt, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const rm = await sharp(rotated).metadata();
  return clipped(rotated, rm.width!, rm.height!, box.x + box.w / 2 - rm.width! / 2, box.y + box.h / 2 - rm.height! / 2, w, h);
}

const SIZE = { thumbnail: { w: 1280, h: 720 }, cover: { w: 1080, h: 1920 } } as const;

let fontPromise: Promise<Font> | null = null;
function headlineFont(): Promise<Font> {
  fontPromise ??= (async () => {
    const candidates = [
      path.join(process.cwd(), "node_modules/@fontsource/anton/files/anton-latin-400-normal.woff"),
      path.join(process.cwd(), "apps/web/node_modules/@fontsource/anton/files/anton-latin-400-normal.woff"),
    ];
    for (const file of candidates) {
      const buf = await readFile(file).catch(() => null);
      if (buf) return parseFont(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
    }
    throw new Error("The thumbnail font (@fontsource/anton) isn't installed. Run pnpm install.");
  })();
  fontPromise.catch(() => (fontPromise = null));
  return fontPromise;
}

function fromDataUrl(dataUrl: string): Buffer {
  const comma = dataUrl.indexOf(",");
  if (!dataUrl.startsWith("data:") || comma < 0) throw new Error("Not a data URL");
  return Buffer.from(dataUrl.slice(comma + 1), "base64");
}

const cleanHex = (c: string | null | undefined, fallback: string) => (c && /^#[0-9a-f]{6}$/i.test(c.trim()) ? c.trim() : fallback);
const words = (t: string | null | undefined) => (t ?? "").toUpperCase().replace(/\s+/g, " ").trim();
const svg = (w: number, h: number, body: string, defs = "") => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>`);

/** Split text into 1..maxLines balanced lines that fit the box, as big as possible. */
function fitText(font: Font, text: string, maxWidth: number, maxHeight: number, maxLines: number, lineGap = 1.02) {
  const ws = words(text).split(" ").filter(Boolean);
  let best: { lines: string[]; size: number } = { lines: [ws.join(" ")], size: 10 };
  for (let n = 1; n <= Math.min(maxLines, ws.length); n++) {
    const target = ws.join(" ").length / n;
    const lines: string[] = [];
    let cur: string[] = [];
    for (const w of ws) {
      const next = [...cur, w].join(" ");
      if (cur.length && next.length > target * 1.15 && lines.length < n - 1) {
        lines.push(cur.join(" "));
        cur = [w];
      } else cur.push(w);
    }
    if (cur.length) lines.push(cur.join(" "));
    const widest = Math.max(...lines.map((l) => font.getAdvanceWidth(l, 100)));
    const size = Math.floor(Math.min((maxWidth / widest) * 100, maxHeight / (lines.length * lineGap)));
    if (size > best.size) best = { lines, size };
  }
  return best;
}

const SHADOW = (id: string, size: number, opacity = 0.6) =>
  `<filter id="${id}" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="${Math.round(size * 0.04)}" stdDeviation="${Math.max(2, Math.round(size * 0.05))}" flood-color="#000" flood-opacity="${opacity}"/></filter>`;

/** Lines of heavy condensed text. Returns the SVG and the box it really used. */
async function textBlock(o: { w: number; h: number; box: { x: number; y: number; w: number; h: number }; align: "left" | "center" | "right"; text: string; highlight?: string | null; accent: string; maxLines: number }) {
  const font = await headlineFont();
  const { lines, size } = fitText(font, o.text, o.box.w, o.box.h, o.maxLines);
  const lineH = size * 1.0;
  const top = o.box.y + (o.box.h - lineH * lines.length) / 2;
  const hl = words(o.highlight).replace(/[^\p{L}\p{N}]/gu, "");
  const stroke = Math.max(3, Math.round(size * 0.045));
  const parts: string[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  lines.forEach((line, i) => {
    const width = font.getAdvanceWidth(line, size);
    const x0 = o.align === "left" ? o.box.x : o.align === "right" ? o.box.x + o.box.w - width : o.box.x + (o.box.w - width) / 2;
    minX = Math.min(minX, x0);
    maxX = Math.max(maxX, x0 + width);
    const baseline = top + lineH * i + size * 0.88;
    let x = x0;
    const space = font.getAdvanceWidth(" ", size);
    for (const word of line.split(" ")) {
      const ww = font.getAdvanceWidth(word, size);
      const isHl = hl && word.replace(/[^\p{L}\p{N}]/gu, "") === hl;
      const d = font.getPath(word, x, baseline, size).toPathData(1);
      parts.push(`<path d="${d}" fill="${isHl ? o.accent : "url(#white)"}" stroke="#0A0A0A" stroke-width="${stroke}" stroke-linejoin="round" paint-order="stroke"/>`);
      x += ww + space;
    }
  });
  const defs = `${SHADOW("ts", size)}<linearGradient id="white" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E4E7EC"/></linearGradient>`;
  return { svg: svg(o.w, o.h, `<g filter="url(#ts)">${parts.join("")}</g>`, defs), used: { x: minX, y: top, w: maxX - minX, h: lineH * lines.length } };
}

/** The giant word behind the head: metallic white, full width. */
async function bigWordLayer(w: number, h: number, text: string, box: { x: number; y: number; w: number; h: number }) {
  const font = await headlineFont();
  const { lines, size } = fitText(font, text, box.w, box.h, 2, 0.96);
  const lineH = size * 0.96;
  const parts = lines.map((line, i) => {
    const width = font.getAdvanceWidth(line, size);
    const x = box.x + (box.w - width) / 2;
    return `<path d="${font.getPath(line, x, box.y + lineH * i + size * 0.88, size).toPathData(1)}" fill="url(#metal)"/>`;
  });
  const defs = `${SHADOW("bs", size, 0.7)}<linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.55" stop-color="#E9ECF1"/><stop offset="1" stop-color="#A9B0BC"/></linearGradient>`;
  return svg(w, h, `<g filter="url(#bs)">${parts.join("")}</g>`, defs);
}

/** A small slanted bar with a label, centred on (cx, cy). */
async function tagLayer(w: number, h: number, text: string, cx: number, cy: number, height: number, accent: string, maxWidth: number) {
  const font = await headlineFont();
  const label = words(text);
  let size = height * 0.78;
  const width = () => font.getAdvanceWidth(label, size);
  if (width() > maxWidth * 0.86) size = (maxWidth * 0.86 * size) / width();
  const tw = width();
  const padX = size * 0.45;
  const bw = tw + padX * 2;
  const bh = size * 1.28;
  const x = cx - bw / 2;
  const y = cy - bh / 2;
  const d = font.getPath(label, cx - tw / 2, y + bh / 2 + size * 0.36, size).toPathData(1);
  const dark = luminance(accent) > 0.55;
  const body = `<g transform="rotate(-3 ${cx} ${cy})" filter="url(#tg)"><rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="${size * 0.12}" fill="${accent}"/><path d="${d}" fill="${dark ? "#0B0B0B" : "#FFFFFF"}"/></g>`;
  return svg(w, h, body, SHADOW("tg", size, 0.5));
}

function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/** A hand-drawn dashed arrow from (x1, y1) curving to (x2, y2). */
function arrowLayer(w: number, h: number, x1: number, y1: number, x2: number, y2: number) {
  const cx = (x1 + x2) / 2 + (y2 - y1) * 0.35;
  const cy = (y1 + y2) / 2 - Math.abs(x2 - x1) * 0.35;
  const ang = Math.atan2(y2 - cy, x2 - cx);
  const len = Math.max(14, Math.hypot(x2 - x1, y2 - y1) * 0.12);
  const a1 = ang + Math.PI * 0.82;
  const a2 = ang - Math.PI * 0.82;
  const head = `M ${x2 + Math.cos(a1) * len} ${y2 + Math.sin(a1) * len} L ${x2} ${y2} L ${x2 + Math.cos(a2) * len} ${y2 + Math.sin(a2) * len}`;
  const sw = Math.max(4, w * 0.004);
  return svg(
    w,
    h,
    `<g fill="none" stroke="#FFFFFF" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" filter="url(#as)"><path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" stroke-dasharray="${sw * 3} ${sw * 2.2}"/><path d="${head}"/></g>`,
    SHADOW("as", 40, 0.5),
  );
}

/** The cut-out, trimmed and scaled to `height`, with a soft shadow and an accent rim glow behind it. */
export async function faceLayer(dataUrl: string, height: number, maxWidth: number, accent: string) {
  const trimmed = await sharp(fromDataUrl(dataUrl)).ensureAlpha().trim({ threshold: 1 }).png().toBuffer();
  // A touch more contrast and punch, like a graded thumbnail face (features untouched).
  const scaled = await sharp(trimmed).resize({ height, width: maxWidth, fit: "inside" }).linear(1.06, -6).modulate({ saturation: 1.06 }).sharpen({ sigma: 0.8 }).png().toBuffer();
  const meta = await sharp(scaled).metadata();
  const w = meta.width!;
  const h = meta.height!;
  const pad = Math.round(h * 0.06);
  const alpha = await sharp(scaled)
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
    .then((b) => sharp(b).extractChannel(3).toColourspace("b-w").png().toBuffer());
  const glowMask = await sharp(alpha).blur(Math.max(4, h * 0.025)).linear(0.75, 0).toBuffer();
  const shadowMask = await sharp(alpha).blur(Math.max(6, h * 0.045)).linear(0.7, 0).toBuffer();
  const W = w + pad * 2;
  const H = h + pad * 2;
  const n = parseInt(accent.slice(1), 16);
  const solid = (r: number, g: number, b: number) => sharp({ create: { width: W, height: H, channels: 3, background: { r, g, b } } });
  const glow = await solid((n >> 16) & 255, (n >> 8) & 255, n & 255).joinChannel(glowMask).png().toBuffer();
  const shadow = await solid(0, 0, 0).joinChannel(shadowMask).png().toBuffer();
  const out = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([
      { input: shadow, left: Math.round(pad * 0.25), top: Math.round(pad * 0.35) },
      { input: glow, left: 0, top: -Math.round(pad * 0.1) },
      { input: scaled, left: pad, top: pad },
    ])
    .png()
    .toBuffer();
  return { buf: out, w: W, h: H, pad, faceW: w, faceH: h };
}

/** sharp needs every overlay inside the canvas: cut off the parts that stick out. */
async function clipped(buf: Buffer, bw: number, bh: number, left: number, top: number, w: number, h: number): Promise<OverlayOptions | null> {
  left = Math.round(left);
  top = Math.round(top);
  const x0 = Math.max(0, left);
  const y0 = Math.max(0, top);
  const x1 = Math.min(w, left + bw);
  const y1 = Math.min(h, top + bh);
  if (x1 <= x0 || y1 <= y0) return null;
  const input = await sharp(buf).extract({ left: x0 - left, top: y0 - top, width: x1 - x0, height: y1 - y0 }).png().toBuffer();
  return { input, left: x0, top: y0 };
}

/** Cinematic grade: vignette and a dark band where the words go. */
function grade(w: number, h: number, textSide: "left" | "right" | "top" | "none") {
  const band =
    textSide === "none"
      ? ""
      : textSide === "top"
        ? `<rect width="100%" height="100%" fill="url(#bt)"/>`
        : `<rect width="100%" height="100%" fill="url(#bs)"/>`;
  const defs = `<radialGradient id="v" cx="0.5" cy="0.45" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.6"/></radialGradient>
<linearGradient id="bt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.55"/><stop offset="0.5" stop-color="#000" stop-opacity="0"/></linearGradient>
<linearGradient id="bs" x1="${textSide === "left" ? 0 : 1}" y1="0" x2="${textSide === "left" ? 1 : 0}" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.55"/><stop offset="0.6" stop-color="#000" stop-opacity="0"/></linearGradient>`;
  return svg(w, h, `<rect width="100%" height="100%" fill="url(#v)"/>${band}`, defs);
}

/** Place icons (scaled to `size`) at the given centres. */
async function iconLayers(icons: Buffer[], spots: { cx: number; cy: number; size: number }[], w: number, h: number): Promise<OverlayOptions[]> {
  const out: OverlayOptions[] = [];
  for (const [i, spot] of spots.entries()) {
    const ic = icons[i];
    if (!ic) break;
    const b = await sharp(ic).resize({ width: Math.round(spot.size) }).png().toBuffer();
    const m = await sharp(b).metadata();
    const o = await clipped(b, m.width!, m.height!, spot.cx - m.width! / 2, spot.cy - m.height! / 2, w, h);
    if (o) out.push(o);
  }
  return out;
}

/** Scene mode: the AI already drew Kalyan and the tools; add only the words, in the area it kept empty. */
async function sceneWords(input: ArtInput, w: number, h: number, accent: string): Promise<OverlayOptions[]> {
  const out: OverlayOptions[] = [];
  const big = words(input.bigWord);
  const text = words(input.text);
  const tag = words(input.tag);
  const area = input.kind === "cover" ? "top" : (input.textArea ?? "top");
  out.push({ input: grade(w, h, area), left: 0, top: 0 });
  if (area === "top") {
    const word = big || text;
    const box = input.kind === "cover" ? { x: w * 0.05, y: h * 0.06, w: w * 0.9, h: h * 0.2 } : { x: w * 0.03, y: h * 0.02, w: w * 0.94, h: h * 0.3 };
    if (word) out.push({ input: await bigWordLayer(w, h, word, box), left: 0, top: 0 });
    // The hook text matters more than the tag: with a giant word on top, the hook goes in the slanted bar.
    const label = big && text && text !== big ? text : tag;
    if (label) out.push({ input: await tagLayer(w, h, label, w / 2, input.kind === "cover" ? h * 0.3 : h * 0.9, input.kind === "cover" ? h * 0.05 : h * 0.09, accent, w * 0.6), left: 0, top: 0 });
  } else {
    const boxW = w * 0.44;
    const proof = input.kind === "thumbnail" ? input.proof : null;
    // With a real proof card, the words take the top of the side and the card the rest.
    const box = { x: area === "left" ? w * 0.04 : w - boxW - w * 0.04, y: h * (proof ? 0.05 : 0.1), w: boxW, h: h * (proof ? 0.3 : tag ? 0.62 : 0.78) };
    const t = await textBlock({ w, h, box, align: area, text: text || big, highlight: input.highlight, accent, maxLines: proof ? 2 : 3 });
    out.push({ input: t.svg, left: 0, top: 0 });
    let below = t.used.y + t.used.h;
    if (tag) {
      const cx = area === "left" ? t.used.x + Math.min(t.used.w, w * 0.36) / 2 : t.used.x + t.used.w - Math.min(t.used.w, w * 0.36) / 2;
      out.push({ input: await tagLayer(w, h, tag, cx, t.used.y + t.used.h + h * 0.08, h * 0.09, accent, w * 0.4), left: 0, top: 0 });
      below += h * 0.14;
    }
    if (proof) {
      const card = await proofLayer(proof, { x: box.x, y: below + h * 0.03, w: boxW, h: h * 0.97 - below - h * 0.03 }, w, h, area === "left" ? -4 : 4);
      if (card) out.push(card);
    }
    if (input.arrow && !proof) {
      const sx = area === "left" ? t.used.x + t.used.w + w * 0.015 : t.used.x - w * 0.015;
      out.push({ input: arrowLayer(w, h, sx, t.used.y + t.used.h * 0.3, area === "left" ? w * 0.56 : w * 0.44, h * 0.6), left: 0, top: 0 });
    }
  }
  return out;
}

export async function composeArt(input: ArtInput): Promise<string> {
  const { w, h } = SIZE[input.kind];
  const accent = cleanHex(input.accent, "#FFD400");
  if (input.scene) {
    const bg = sharp(fromDataUrl(input.background)).resize(w, h, { fit: "cover", position: "attention" });
    const out = await bg.composite(await sceneWords(input, w, h, accent)).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  }
  const icons = input.icons ?? [];
  let bg = sharp(fromDataUrl(input.background)).resize(w, h, { fit: "cover", position: "attention" }).linear(1.08, -8).modulate({ saturation: 1.1 });
  if (input.softenBackground) bg = bg.blur(4).modulate({ brightness: 0.7 });
  const layers: OverlayOptions[] = [];
  const add = (o: OverlayOptions | null) => o && layers.push(o);
  const hasFace = Boolean(input.face);
  const big = words(input.bigWord);
  const text = words(input.text);
  const tag = words(input.tag);

  if (input.kind === "thumbnail") {
    const layout: Layout = !hasFace ? "face-center" : input.layout;
    if (layout === "face-center") {
      // Giant word across the top, head in front of it, tag over the chest.
      layers.push({ input: grade(w, h, "top"), left: 0, top: 0 });
      const word = big || text;
      if (word) layers.push({ input: await bigWordLayer(w, h, word, { x: w * 0.03, y: h * 0.03, w: w * 0.94, h: h * (hasFace ? 0.4 : 0.56) }), left: 0, top: 0 });
      // One icon: in front, lower right. Two: left and right of him (a "versus").
      const spots = icons.length === 1 ? [{ cx: w * 0.8, cy: h * 0.6, size: h * 0.42 }] : [{ cx: w * 0.15, cy: h * 0.6, size: h * 0.4 }, { cx: w * 0.85, cy: h * 0.6, size: h * 0.4 }];
      if (icons.length) layers.push(...(await iconLayers(icons, spots, w, h)));
      if (hasFace) {
        const f = await faceLayer(input.face!, Math.round(h * 0.86), Math.round(w * 0.56), accent);
        add(await clipped(f.buf, f.w, f.h, (w - f.w) / 2, h - f.h + f.pad, w, h));
      }
      // The hook text matters more than the tag: with a giant word on top, the hook goes in the slanted bar.
    const label = big && text && text !== big ? text : tag;
      if (label) layers.push({ input: await tagLayer(w, h, label, w / 2, h * 0.86, h * 0.1, accent, w * 0.6), left: 0, top: 0 });
    } else {
      const textSide = layout === "face-right" ? "left" : "right";
      layers.push({ input: grade(w, h, textSide), left: 0, top: 0 });
      // The icon sits between the words and him, half behind his shoulder.
      if (icons.length) layers.push(...(await iconLayers(icons, [{ cx: layout === "face-right" ? w * 0.52 : w * 0.48, cy: h * 0.66, size: h * 0.34 }], w, h)));
      const f = await faceLayer(input.face!, Math.round(h * 0.94), Math.round(w * 0.5), accent);
      const left = layout === "face-right" ? w - f.w + f.pad * 0.4 : -f.pad * 0.4;
      add(await clipped(f.buf, f.w, f.h, left, h - f.h + f.pad, w, h));
      const words = text || big;
      const boxW = w * 0.52;
      const proof = input.proof ?? null;
      const box = { x: textSide === "left" ? w * 0.045 : w - boxW - w * 0.045, y: h * (proof ? 0.05 : 0.1), w: boxW, h: h * (proof ? 0.3 : tag ? 0.62 : 0.78) };
      const t = await textBlock({ w, h, box, align: textSide, text: words, highlight: input.highlight, accent, maxLines: proof ? 2 : 3 });
      layers.push({ input: t.svg, left: 0, top: 0 });
      let below = t.used.y + t.used.h;
      if (tag) {
        const tagCx = textSide === "left" ? t.used.x + Math.min(t.used.w, w * 0.4) / 2 : t.used.x + t.used.w - Math.min(t.used.w, w * 0.4) / 2;
        layers.push({ input: await tagLayer(w, h, tag, tagCx, t.used.y + t.used.h + h * 0.08, h * 0.09, accent, w * 0.44), left: 0, top: 0 });
        below += h * 0.14;
      }
      if (proof) add(await proofLayer(proof, { x: box.x, y: below + h * 0.03, w: boxW * 0.9, h: h * 0.97 - below - h * 0.03 }, w, h, textSide === "left" ? -4 : 4));
      if (input.arrow && !proof) {
        const sx = textSide === "left" ? t.used.x + t.used.w + w * 0.015 : t.used.x - w * 0.015;
        const ex = textSide === "left" ? w * 0.6 : w * 0.4;
        layers.push({ input: arrowLayer(w, h, sx, t.used.y + t.used.h * 0.3, ex, h * 0.62), left: 0, top: 0 });
      }
    }
  } else {
    // Reel cover: giant word in the upper middle (inside the grid's square), head in front, tag over the chest.
    layers.push({ input: grade(w, h, "top"), left: 0, top: 0 });
    const word = big || text;
    if (word) layers.push({ input: await bigWordLayer(w, h, word, { x: w * 0.05, y: h * 0.2, w: w * 0.9, h: h * 0.2 }), left: 0, top: 0 });
    const spots = icons.length === 1 ? [{ cx: w * 0.78, cy: h * 0.6, size: w * 0.34 }] : [{ cx: w * 0.17, cy: h * 0.58, size: w * 0.3 }, { cx: w * 0.83, cy: h * 0.58, size: w * 0.3 }];
    if (icons.length) layers.push(...(await iconLayers(icons, spots, w, h)));
    if (hasFace) {
      const f = await faceLayer(input.face!, Math.round(h * 0.6), Math.round(w * 0.98), accent);
      add(await clipped(f.buf, f.w, f.h, (w - f.w) / 2, h - f.h + f.pad, w, h));
    }
    // The hook text matters more than the tag: with a giant word on top, the hook goes in the slanted bar.
    const label = big && text && text !== big ? text : tag;
    if (label) layers.push({ input: await tagLayer(w, h, label, w / 2, h * 0.79, h * 0.055, accent, w * 0.86), left: 0, top: 0 });
  }

  const out = await bg.composite(layers).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}
