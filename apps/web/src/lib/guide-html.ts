import { readFile } from "node:fs/promises";
import path from "node:path";
import sanitizeHtml from "sanitize-html";
import { marked } from "marked";

/**
 * Resource guides (from Upload Packages) in Kalyan's guide format: Markdown → safe HTML, styled like his
 * "GitHub Goldmine" PDF (dark header band with a yellow badge, numbered sections with a violet rule,
 * tables, dark code blocks, violet / green / amber callouts, a checklist). Used for the page on
 * aiwithkalyan.com and, as a full document, for the PDF.
 */

export interface GuideDoc {
  title: string;
  summary?: string | null;
  badge?: string | null;
  sourceNote?: string | null;
  body: string;
  url?: string | null;
}

const CALLOUT = /^<blockquote>\s*<p>\[!(TIP|NOTE|WARNING|IMPORTANT|CAUTION)\]\s*/i;

/** Markdown → sanitised HTML with callout and checklist classes. */
export function guideBodyHtml(markdown: string): string {
  const raw = marked.parse(markdown, { gfm: true, breaks: false, async: false }) as string;
  // "> [!TIP] text" → a green callout; "> [!WARNING]" → amber; a plain quote → violet.
  const withCallouts = raw.replace(/<blockquote>[\s\S]*?<\/blockquote>/g, (block) => {
    const m = block.match(CALLOUT);
    if (!m) return block.replace("<blockquote>", '<blockquote class="callout">');
    const kind = m[1]!.toUpperCase();
    const cls = kind === "TIP" ? "callout tip" : kind === "WARNING" || kind === "CAUTION" ? "callout warn" : "callout";
    return block.replace(CALLOUT, `<blockquote class="${cls}"><p>`);
  });
  // Task lists: marked writes disabled checkboxes; show them as empty boxes the reader ticks on paper.
  const withChecks = withCallouts.replace(/<li><input (?:checked="" )?disabled="" type="checkbox"(?: checked="")?>\s*/g, '<li class="task"><span class="box">☐</span> ');
  return sanitizeHtml(withChecks, {
    allowedTags: ["h1", "h2", "h3", "h4", "p", "a", "ul", "ol", "li", "strong", "em", "code", "pre", "blockquote", "table", "thead", "tbody", "tr", "th", "td", "hr", "br", "span", "del"],
    allowedAttributes: { a: ["href", "target", "rel"], blockquote: ["class"], li: ["class"], span: ["class"], code: ["class"], th: ["align"], td: ["align"] },
    allowedClasses: { blockquote: ["callout", "tip", "warn"], li: ["task"], span: ["box"], code: ["language-*"] },
    allowedSchemes: ["https", "http", "mailto"],
    transformTags: { a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener" }) },
  });
}

/** The guide's look. `scope` prefixes every rule so it can sit inside the site page too. */
export function guideCss(scope = ".guide"): string {
  const s = scope;
  return `
${s}{--ink:#16161d;--dim:#4a4d57;--rule:#8b7cf6;--violet:#6d4fe0;--tint:#f1eefe;--tip:#ecf8f1;--tipbar:#2fa866;--warn:#fff6e5;--warnbar:#e0a100;--code:#121218;--line:#e6e7ec;color:var(--ink);font-size:15.5px;line-height:1.62}
${s} h2{font-size:1.32em;font-weight:700;margin:1.7em 0 .7em;padding-bottom:.35em;border-bottom:2px solid var(--rule)}
${s}>:first-child{margin-top:0}
${s} h3{font-size:1.08em;font-weight:700;margin:1.3em 0 .5em}
${s} p{margin:.65em 0}
${s} a{color:var(--violet);text-decoration:underline;text-underline-offset:2px}
${s} ul,${s} ol{margin:.6em 0;padding-left:1.4em}
${s} li{margin:.3em 0}
${s} li.task{list-style:none;margin-left:-1.4em}
${s} .box{color:var(--violet);font-size:1.05em;margin-right:.25em}
${s} code{font-family:"JetBrains Mono",ui-monospace,Menlo,monospace;font-size:.86em;background:#f0f1f4;border-radius:5px;padding:.12em .4em}
${s} pre{background:var(--code);color:#f4f4f6;border-radius:10px;padding:14px 16px;overflow-x:auto;margin:.7em 0;white-space:pre-wrap;word-break:break-word}
${s} pre code{background:none;padding:0;color:inherit;font-size:.86em}
${s} table{width:100%;border-collapse:collapse;margin:.8em 0;font-size:.95em}
${s} th{background:#f5f5f8;text-align:left;font-weight:700}
${s} th,${s} td{padding:9px 10px;border-bottom:1px solid var(--line);vertical-align:top}
${s} blockquote.callout{margin:1em 0;padding:12px 18px;border-left:5px solid var(--rule);background:var(--tint);border-radius:0 12px 12px 0}
${s} blockquote.callout.tip{border-left-color:var(--tipbar);background:var(--tip)}
${s} blockquote.callout.warn{border-left-color:var(--warnbar);background:var(--warn)}
${s} blockquote p{margin:.3em 0}
${s} hr{border:0;border-top:1px solid var(--line);margin:1.5em 0}`;
}

async function fontFace(family: string, file: string, weight: number): Promise<string> {
  for (const base of [path.join(process.cwd(), "node_modules"), path.join(process.cwd(), "apps/web/node_modules")]) {
    const buf = await readFile(path.join(base, file)).catch(() => null);
    if (buf) return `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${buf.toString("base64")}) format("woff2")}`;
  }
  return "";
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** A full HTML document for the PDF (A4), in the guide style. */
export async function guidePdfHtml(doc: GuideDoc): Promise<string> {
  const fonts = (
    await Promise.all([
      fontFace("Inter", "@fontsource/inter/files/inter-latin-400-normal.woff2", 400),
      fontFace("Inter", "@fontsource/inter/files/inter-latin-600-normal.woff2", 600),
      fontFace("Inter", "@fontsource/inter/files/inter-latin-700-normal.woff2", 700),
      fontFace("Inter", "@fontsource/inter/files/inter-latin-800-normal.woff2", 800),
      fontFace("JetBrains Mono", "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2", 400),
      fontFace("JetBrains Mono", "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2", 500),
    ])
  ).join("");
  const byline = ["AI with Kalyan · aiwithkalyan.com", doc.sourceNote].filter(Boolean).join(" · ");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(doc.title)}</title><style>
${fonts}
@page{size:A4;margin:14mm 0 12mm}
@page :first{margin-top:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Inter,system-ui,sans-serif;background:#fff}
.head{background:radial-gradient(120% 140% at 30% 0%,#2a2350 0%,#121025 45%,#0b0a14 100%);color:#fff;padding:44px 54px 36px}
.badge{display:inline-block;background:#ffd84d;color:#14121f;font-family:"JetBrains Mono",monospace;font-weight:500;letter-spacing:.14em;font-size:12.5px;padding:7px 12px;border-radius:3px;margin-bottom:18px;text-transform:uppercase}
.head h1{font-size:34px;line-height:1.14;font-weight:800;margin:0 0 10px;letter-spacing:-.01em}
.head .sum{font-size:16.5px;color:#cfcbe6;margin:0 0 20px}
.head .by{font-size:12.5px;color:#a9a4c7}
.main{padding:16px 54px 30px}
.foot{margin:26px 54px 40px;padding-top:12px;border-top:1px solid #e6e7ec;color:#6b6e78;font-size:11.5px;line-height:1.5}
h2,h3{break-after:avoid}pre,table,blockquote,tr{break-inside:avoid}
${guideCss(".main")}
</style></head><body>
<div class="head">${doc.badge ? `<div class="badge">${esc(doc.badge)}</div>` : ""}<h1>${esc(doc.title)}</h1>${doc.summary ? `<p class="sum">${esc(doc.summary)}</p>` : ""}<div class="by">${esc(byline)}</div></div>
<div class="main">${guideBodyHtml(doc.body)}</div>
<div class="foot">Made by AI with Kalyan · aiwithkalyan.com · Follow @ai_with_kalyan on Instagram and AI with Kalyan on YouTube. Tools change between releases: always check the official docs for the latest steps.${doc.url ? ` Online version: ${esc(doc.url)}` : ""}</div>
</body></html>`;
}
