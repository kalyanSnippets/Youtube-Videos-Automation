import sharp from "sharp";
import * as simpleIcons from "simple-icons";

/**
 * Real tool logos for thumbnails, turned into glossy 3D app icons (like the top creators' thumbnails).
 *   1. the open brand-icon library (simple-icons, CC0): exact vector logo + the brand's colour,
 *   2. the tool's own website icon (apple-touch-icon, then the Google / DuckDuckGo favicon services).
 * Each found logo is drawn by us, so the logo itself is never invented by AI.
 */

export interface ToolRef {
  /** "Kimi", "Claude", "ChatGPT". */
  name: string;
  /** Official website, e.g. "kimi.com". */
  domain?: string | null;
}

export interface Logo {
  name: string;
  /** Where it came from, for the log. */
  source: string;
  /** A vector logo (one path, 24x24 box) and its brand colour… */
  path?: string;
  hex?: string;
  /** …or a picture of the logo (data URL). */
  image?: string;
}

type SimpleIcon = { title: string; slug: string; hex: string; path: string };
const ICONS: SimpleIcon[] = Object.values(simpleIcons as Record<string, unknown>).filter(
  (x): x is SimpleIcon => Boolean(x && typeof x === "object" && "path" in x && "title" in x),
);

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** Names people say → the library's title. */
const ALIASES: Record<string, string> = { claudeai: "claude", geminiai: "googlegemini", gemini: "googlegemini", kimiai: "kimi", kimik2: "kimi", metaai: "metaai", githubcopilot: "githubcopilot", copilot: "githubcopilot", hf: "huggingface" };

function fromLibrary(name: string): Logo | null {
  const n = ALIASES[norm(name)] ?? norm(name);
  const hit = ICONS.find((i) => norm(i.title) === n || i.slug === n) ?? ICONS.find((i) => norm(i.title).startsWith(n) && n.length >= 4);
  return hit ? { name, source: `simple-icons (${hit.title})`, path: hit.path, hex: `#${hit.hex}` } : null;
}

async function fetchPicture(url: string): Promise<Buffer | null> {
  const res = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: { "user-agent": "Mozilla/5.0 (thumbnail maker)" } }).catch(() => null);
  if (!res?.ok || !/image/.test(res.headers.get("content-type") ?? "")) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  const meta = await sharp(buf).metadata().catch(() => null);
  return meta && (meta.width ?? 0) >= 96 ? buf : null;
}

async function fromWebsite(name: string, domain: string): Promise<Logo | null> {
  const d = domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const tries = [`https://${d}/apple-touch-icon.png`, `https://www.google.com/s2/favicons?domain=${d}&sz=256`, `https://icons.duckduckgo.com/ip3/${d}.ico`];
  for (const url of tries) {
    const buf = await fetchPicture(url);
    if (!buf) continue;
    const png = await sharp(buf).resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    return { name, source: url, image: `data:image/png;base64,${png.toString("base64")}` };
  }
  return null;
}

const KNOWN_DOMAINS: Record<string, string> = { chatgpt: "chatgpt.com", openai: "openai.com", gpt: "chatgpt.com", codex: "openai.com", sora: "openai.com", grok: "x.ai", xai: "x.ai", lovable: "lovable.dev", midjourney: "midjourney.com", canva: "canva.com" };

export async function findLogo(tool: ToolRef): Promise<Logo | null> {
  const lib = fromLibrary(tool.name);
  if (lib) return lib;
  const domain = tool.domain || KNOWN_DOMAINS[norm(tool.name)] || null;
  return domain ? fromWebsite(tool.name, domain).catch(() => null) : null;
}

function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)))));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** A glossy 3D app icon (PNG with transparency), `size` px, tilted by `tilt` degrees. */
export async function icon3D(logo: Logo, size = 360, tilt = 0): Promise<Buffer> {
  const S = 512;
  const r = 112;
  const base = logo.path ? logo.hex ?? "#222222" : "#FFFFFF";
  const tileTop = shade(base, 0.28);
  const tileBottom = shade(base, -0.28);
  const glyph = logo.path ? (luminance(base) > 0.62 ? "#111111" : "#FFFFFF") : null;
  const inner = logo.path
    ? `<g transform="translate(${S / 2 - 150} ${S / 2 - 150}) scale(${300 / 24})"><path d="${logo.path}" fill="${glyph}"/></g>`
    : `<image href="${logo.image}" x="${S / 2 - 165}" y="${S / 2 - 165}" width="330" height="330" preserveAspectRatio="xMidYMid meet"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S + 40}" viewBox="0 0 ${S} ${S + 40}">
<defs>
 <linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tileTop}"/><stop offset="1" stop-color="${tileBottom}"/></linearGradient>
 <linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
 <filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="18" stdDeviation="16" flood-color="#000" flood-opacity="0.55"/></filter>
 <filter id="gs"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000" flood-opacity="0.35"/></filter>
</defs>
<g filter="url(#sh)">
 <rect x="8" y="30" width="${S - 16}" height="${S - 16}" rx="${r}" fill="${tileBottom}"/>
 <rect x="8" y="8" width="${S - 16}" height="${S - 16}" rx="${r}" fill="url(#t)"/>
</g>
<rect x="14" y="14" width="${S - 28}" height="${S - 28}" rx="${r - 6}" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="5"/>
<g filter="url(#gs)">${inner}</g>
<path d="M ${8 + r} 8 H ${S - 8 - r} A ${r} ${r} 0 0 1 ${S - 8} ${8 + r} V ${S * 0.42} Q ${S / 2} ${S * 0.3} 8 ${S * 0.46} V ${8 + r} A ${r} ${r} 0 0 1 ${8 + r} 8 Z" fill="url(#gl)"/>
</svg>`;
  let img = sharp(Buffer.from(svg)).resize(size).png();
  if (tilt) img = sharp(await img.toBuffer()).rotate(tilt, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png();
  return img.toBuffer();
}
