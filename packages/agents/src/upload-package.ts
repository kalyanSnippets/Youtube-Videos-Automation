import { eq } from "drizzle-orm";
import { generateImageRouted, generateRouted, hermesImageRoute } from "@yaos/ai-providers";
import { schema, type Database } from "@yaos/database";
import type {
  PackageAnalysis,
  PackageContent,
  PackagePromise,
  PackageResource,
  PackageTranscript,
} from "@yaos/database";
import { parseJsonLoose } from "./parse-json";
import { loadImageRoutes, loadRoutes, type TaskKind } from "./routes";
import { rulesPromptFor } from "./step-rules";

/**
 * The AI half of Upload Packages. Every call goes through Hermes on the model set in
 * Settings → AI models (with its backups), and carries Kalyan's channel + publishing rules.
 * Writers write, a separate reviewer checks each part against the transcript; a failed part is
 * rewritten once with the reviewer's notes and checked again.
 */

export interface PackageMeta {
  fileName: string;
  durationSec: number;
  format: "long" | "short";
  platforms: string[];
  notes?: string | null;
}

const CHANNEL = `You work for "AI with Kalyan": a YouTube channel and the Instagram account @ai_with_kalyan with practical,
beginner-friendly AI tutorials, tool tests and news. Kalyan talks like a friend: warm, simple English (sometimes
Telugu + English). Viewers comment a keyword (e.g. "comment SECURE") to get a free resource, which his comment bot
sends them automatically and which is also posted on aiwithkalyan.com. Never invent facts, links, prices or numbers
that aren't in the transcript or that you didn't check. Never use clickbait that the video doesn't deliver.`;

function clock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

/** The transcript as timed lines, trimmed to fit a prompt. */
export function timedTranscript(t: PackageTranscript, maxChars = 60_000): string {
  const lines = t.segments.map((s) => `[${clock(s.start)}] ${s.text}`);
  let out = lines.join("\n");
  if (out.length > maxChars) out = out.slice(0, maxChars) + "\n[…transcript cut for length…]";
  return out;
}

/** "comment SECURE", "Comment the word 'agent'", "type GUIDE in the comments" → the keyword and where it was said. */
export function findPromises(t: PackageTranscript): PackagePromise[] {
  const found = new Map<string, PackagePromise>();
  const patterns = [
    /\bcomment(?:\s+(?:the\s+word|down|below))?\s+["“'‘]?([A-Za-z][A-Za-z0-9]{1,24})["”'’]?/gi,
    /\b(?:type|write|drop)\s+["“'‘]?([A-Za-z][A-Za-z0-9]{1,24})["”'’]?\s+(?:in|into|down in)\s+(?:the\s+)?comments?/gi,
  ];
  const skip = new Set(["BELOW", "DOWN", "THE", "AND", "IF", "WHAT", "YOUR", "ON", "ME", "IN", "THIS", "A", "IT", "SECTION", "BOX"]);
  for (const seg of t.segments) {
    for (const re of patterns) {
      re.lastIndex = 0;
      for (const m of seg.text.matchAll(re)) {
        const keyword = m[1]!.toUpperCase();
        if (skip.has(keyword) || found.has(keyword)) continue;
        found.set(keyword, { keyword, promised: seg.text.trim().slice(0, 300), at: seg.start });
      }
    }
  }
  return [...found.values()];
}

async function channelNotes(db: Database): Promise<string> {
  const [row] = await db.select({ about: schema.siteSettings.about }).from(schema.siteSettings).where(eq(schema.siteSettings.id, 1)).catch(() => []);
  return row?.about?.trim() ? `\n\nAbout Kalyan (his own notes):\n${row.about.trim().slice(0, 3000)}` : "";
}

interface AskOptions<T> {
  db: Database;
  kind: TaskKind;
  task: string;
  system: string;
  user: string;
  shape: string;
  images?: string[];
  /** The answer is worthless without the pictures (scoring images): don't fall back to text only. */
  needsImages?: boolean;
  check: (value: T) => string | null;
}

/** With pictures: the ChatGPT model (it can see them) first, then the task's own models as backups. */
function visionRoute(base: Awaited<ReturnType<typeof loadRoutes>>[TaskKind]) {
  const eye = hermesImageRoute();
  if (base.provider === eye.provider && base.model === eye.model) return base;
  return { ...base, ...eye, backups: [{ provider: base.provider, model: base.model }, ...(base.backups ?? [])] };
}

/** One JSON answer from Hermes, repaired once if it doesn't parse or fails the check. */
async function askJson<T>(o: AskOptions<T>): Promise<{ value: T; label: string }> {
  const routes = await loadRoutes(o.db);
  const rules = await rulesPromptFor(o.db, "PUBLISHING_STRATEGIST").catch(() => "");
  const system = `${CHANNEL}\n\n${o.system}${rules}`;
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const ask = (images?: string[], note = "") =>
      generateRouted({
        route: images?.length ? visionRoute(routes[o.kind]) : routes[o.kind],
        task: o.task,
        systemPrompt: system,
        userPrompt: `${attempt === 0 ? o.user : `${o.user}\n\nYour previous answer was rejected: ${lastError}\nFix it and answer again with valid JSON only.`}${note}`,
        jsonSchemaHint: o.shape,
        maxOutputTokens: 12_000,
        images,
      });
    let result;
    try {
      result = await ask(o.images);
    } catch (error) {
      // Some models on Hermes can't look at pictures and answer 400 "invalid_params": ask again with text only.
      if (!o.images?.length || !/\(400\)|invalid_params|image/i.test((error as Error).message)) throw error;
      if (o.needsImages) throw new Error(`${o.task}: the AI model can't look at pictures (${(error as Error).message.slice(0, 160)})`);
      result = await ask(undefined, "\n\n(The pictures couldn't be attached. Work from the text above.)");
    }
    try {
      const value = parseJsonLoose(result.rawText) as T;
      const problem = o.check(value);
      if (!problem) return { value, label: result.label ?? result.provider };
      lastError = problem;
    } catch (error) {
      lastError = `not valid JSON (${(error as Error).message.slice(0, 120)})`;
    }
  }
  throw new Error(`${o.task}: ${lastError}`);
}

const str = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const arr = (v: unknown) => Array.isArray(v);

// ------------------------------------------------------------------ analysis

const ANALYSIS_SHAPE = `{"summary":"3-5 sentences","topic":"short","audience":"who it's for","takeaways":["..."],
"keyMoments":[{"at":seconds,"label":"..."}],"chapters":[{"at":0,"label":"..."}],
"promises":[{"keyword":"SECURE","promised":"what he said he'd send","at":seconds}],
"mentions":[{"name":"tool or site","url":"only if said or certain, else null"}],
"thumbnailMoments":[{"at":seconds,"why":"what's on screen / why it's striking"}]}`;

export async function analyseVideo(db: Database, p: { meta: PackageMeta; transcript: PackageTranscript; frames: { at: number; dataUrl: string }[] }) {
  const hinted = findPromises(p.transcript);
  const { value, label } = await askJson<PackageAnalysis>({
    db,
    kind: "writing",
    task: "UPLOAD_PACKAGE_ANALYSIS",
    system: `Step 1 of the upload package: understand the finished video before anything is written. Read the timed
transcript and look at the frames (each frame's time is listed in order). Find EVERY place Kalyan asks viewers to
comment a word to get something: that's a promise, and the resource must match exactly what he said he'd send.
Chapters: ${p.meta.format === "long" ? "4-10, the first at 0, each at least 10 seconds apart, labels under 40 characters" : "none for a Short (empty list)"}.
thumbnailMoments: the 3 most striking moments (a reaction, a result on screen, a before/after).`,
    user: `File: ${p.meta.fileName}\nLength: ${clock(p.meta.durationSec)} (${p.meta.format === "short" ? "vertical Short/Reel" : "long video"})
${p.meta.notes ? `Kalyan's notes: ${p.meta.notes}\n` : ""}${hinted.length ? `Keywords heard in the transcript (check them): ${hinted.map((h) => `${h.keyword} at ${clock(h.at)}`).join(", ")}\n` : ""}
Frames attached, in order, at: ${p.frames.map((f) => clock(f.at)).join(", ") || "none"}

Transcript:
${timedTranscript(p.transcript)}${await channelNotes(db)}`,
    shape: ANALYSIS_SHAPE,
    images: p.frames.map((f) => f.dataUrl),
    check: (v) => {
      if (!str(v?.summary) || !arr(v.takeaways) || !arr(v.chapters) || !arr(v.promises)) return "summary, takeaways, chapters and promises are required";
      const missing = hinted.filter((h) => !v.promises.some((x) => x?.keyword?.toUpperCase() === h.keyword));
      if (missing.length) return `the transcript has "comment ${missing.map((m) => m.keyword).join('", "comment ')}": add each as a promise (or explain in its "promised" text why it isn't one)`;
      return null;
    },
  });
  value.promises = value.promises.map((x) => ({ ...x, keyword: String(x.keyword).toUpperCase().replace(/[^A-Z0-9]/g, "") })).filter((x) => x.keyword);
  value.keyMoments ??= [];
  value.mentions ??= [];
  value.thumbnailMoments ??= [];
  return { analysis: value, label };
}

// ------------------------------------------------------------------ listing (YouTube + Instagram)

type Listing = Pick<PackageContent, "youtube" | "instagram" | "checks">;

const LISTING_SHAPE = `{"youtube":{"titles":[{"title":"...","score":0-100,"why":"..."}],"title":"the best one",
"description":"full description","tags":["..."],"hashtags":["#..."],"pinnedComment":"...","chapters":[{"at":0,"label":"..."}],
"category":"Science & Technology"},"instagram":{"caption":"...","hashtags":["#..."],"coverText":"max 5 words"},
"checks":["things Kalyan should double-check"]}`;

function listingRules(meta: PackageMeta, links: ResourceLink[], siteUrl: string) {
  const short = meta.format === "short";
  const linkLines = links.length
    ? links.map((l) => `  - the resource for "${l.keyword}" → ${l.url}`).join("\n")
    : `  - (no resource promised) → ${siteUrl}`;
  return `Write the ready-to-post listing.
Every setup guide, prompt, command, step list and resource lives on aiwithkalyan.com (with a PDF), NOT in the
description. Links to use:
${linkLines}
YouTube:
- titles: 5 options, best first, scored 0-100 for click-through AND honesty. ${short ? "Under 60 characters; Shorts titles are punchy." : "Under 70 characters."}
  Viral but true: curiosity, a clear payoff, numbers or names when the video has them. title = the best one.
- description: SHORT. 1) Two lines that hook and say what they'll learn. 2) For each resource, one line with an emoji,
  what it is and its link, e.g. "📄 Free setup guide + PDF: <link>". 3) At most 3 one-line key points (no how-to steps).
  4) Tools mentioned: name + official link (only real ones). ${short ? "" : "5) The chapters as timestamps (0:00 first). "}Then "More free AI
  resources: ${siteUrl}" and 3 hashtags at the very end. NEVER put setup steps, commands, code, prompts or long lists
  in the description: link to the page instead. No "comment <WORD>" offers in the YouTube description.
- tags: 10-20 search phrases (no #). hashtags: 3-5 for YouTube.${short ? " Include #shorts." : ""}
- pinnedComment: friendly, gives the resource link(s) again, ends with one question to start replies.
- chapters: ${short ? "empty list" : "from the analysis, adjusted to the transcript"}.
Instagram (${meta.platforms.includes("instagram") ? "this video is also posted as a Reel" : "write it anyway; he may post it later"}):
- caption: hook line, 2-4 short value lines, "Comment <KEYWORD> and I'll DM you <the resource> (also free on
  aiwithkalyan.com)", then a line break and the hashtags. No steps or prompts in the caption. hashtags: 8-15, niche
  first. coverText: the words on the Reel cover, max 5 words.
checks: anything uncertain (a name you're unsure how to spell, a claim to verify, a link to add).`;
}

function checkListing(v: Listing, promises: PackagePromise[], links: ResourceLink[]): string | null {
  if (!v?.youtube || !v.instagram) return "youtube and instagram are required";
  if (!str(v.youtube.title) || !arr(v.youtube.titles) || v.youtube.titles.length < 3) return "give at least 3 titles and pick one";
  if (v.youtube.title.length > 100) return "the YouTube title must be under 100 characters";
  if (!str(v.youtube.description) || v.youtube.description.length > 4900) return "the description is required and must be under 4900 characters";
  if (!str(v.instagram.caption) || v.instagram.caption.length > 2150) return "the Instagram caption is required and must be under 2150 characters";
  const d = v.youtube.description;
  for (const l of links) if (!d.includes(l.url)) return `the description must link to ${l.url} (the ${l.keyword} resource)`;
  if (/```/.test(d)) return "no code blocks in the description: the steps are on the resource page";
  const stepLines = d.split("\n").filter((line) => /^\s*(\d+[.)]\s|step\s*\d)/i.test(line)).length;
  if (stepLines >= 3) return "the description has setup steps: remove them and link to the resource page instead";
  if (/\b(npx|npm i|npm install|pip install|curl -|git clone|brew install)\b/i.test(d)) return "no install commands in the description: link to the resource page instead";
  if ((v.youtube.tags ?? []).map(String).join(",").length > 480) return "the tags must be under 480 characters in total";
  if ((v.instagram.hashtags ?? []).length > 30) return "Instagram allows at most 30 hashtags";
  if ((v.instagram.coverText ?? "").trim().split(/\s+/).length > 5) return "the cover text must be 5 words or fewer";
  for (const p of promises) {
    if (!v.instagram.caption.toUpperCase().includes(p.keyword)) return `the Instagram caption must tell viewers to comment ${p.keyword}`;
  }
  return null;
}

function normaliseListing(v: Listing): Listing {
  const tag = (h: string) => (h.trim().startsWith("#") ? h.trim() : `#${h.trim()}`).replace(/\s+/g, "");
  v.youtube.tags = (v.youtube.tags ?? []).map((t) => String(t).replace(/^#/, "").trim()).filter(Boolean).slice(0, 30);
  v.youtube.hashtags = (v.youtube.hashtags ?? []).map(String).map(tag).slice(0, 15);
  v.youtube.chapters = (v.youtube.chapters ?? []).filter((c) => c && typeof c.at === "number" && str(c.label));
  v.youtube.pinnedComment ??= "";
  v.youtube.category ||= "Science & Technology";
  v.instagram.hashtags = (v.instagram.hashtags ?? []).map(String).map(tag).slice(0, 30);
  v.instagram.coverText ??= "";
  v.checks = (v.checks ?? []).map(String);
  return v;
}

/** Where each promised resource lives on aiwithkalyan.com (decided before the listing is written). */
export interface ResourceLink {
  keyword: string;
  url: string;
}

export async function writeListing(
  db: Database,
  p: { meta: PackageMeta; transcript: PackageTranscript; analysis: PackageAnalysis; links: ResourceLink[]; siteUrl: string; feedback?: string; current?: Listing },
) {
  const { value, label } = await askJson<Listing>({
    db,
    kind: "writing",
    task: "UPLOAD_PACKAGE_LISTING",
    system: listingRules(p.meta, p.links, p.siteUrl),
    user: `${p.feedback && p.current ? `Rewrite this listing. Fix exactly these problems and keep what's good:\n${p.feedback}\n\nCurrent listing:\n${JSON.stringify(p.current)}\n\n` : ""}Analysis:\n${JSON.stringify(p.analysis)}\n\nTranscript:\n${timedTranscript(p.transcript, 40_000)}${p.meta.notes ? `\n\nKalyan's notes: ${p.meta.notes}` : ""}${await channelNotes(db)}`,
    shape: LISTING_SHAPE,
    check: (v) => checkListing(v, p.analysis.promises, p.links),
  });
  return { listing: normaliseListing(value), label };
}

// ------------------------------------------------------------------ Kalyan's own package doc

/**
 * Kalyan's upload package doc (from the reel's Drive folder) → the listing, copying his words. Only
 * the parts that later score under 90 are rewritten (by the normal review step).
 */
export async function importListing(db: Database, p: { doc: string; libraryUrl: string | null; format: string | null }) {
  const short = p.format !== "long";
  const { value, label } = await askJson<Listing & { keywords?: string[] }>({
    db,
    kind: "writing",
    task: "UPLOAD_PACKAGE_IMPORT",
    system: `Kalyan already wrote this video's upload package as a document. Turn it into the JSON asked for, COPYING his
words exactly (same emojis, line breaks and order). Don't rewrite, shorten or add anything, except:
- youtube.titles: every title in the doc, best first, with "score" = your honest 0-100 score for clicks + search and
  "why" in a few words. youtube.title = the one he marked to use (e.g. "← use this one"), else the first.
- youtube.description: his description as written.${p.libraryUrl ? ` Where it links the free guide (or just "aiwithkalyan.com" for the guide), use ${p.libraryUrl} so viewers land on this video's guide page.` : ""}
- youtube.tags: his tags (no #). youtube.hashtags: the hashtags at the end of his description${short ? " (keep #Shorts)" : ""}.
- youtube.pinnedComment: his YouTube pinned comment if there is one, else "".
- youtube.category: his category, else "Science & Technology". chapters: [].
- instagram.caption: his caption WITHOUT the hashtag line at the end; instagram.hashtags: those hashtags.
  instagram.coverText: his cover text (max 5 words: shorten only if longer).
- keywords: the comment keyword(s) viewers type (e.g. ["RATTLE"]), upper case.
- checks: anything that looks unfinished (placeholders like [attach ...], missing links). Leave notes like
  keyword research tables and story slides out of everything.`,
    user: `Kalyan's upload package:\n\n${p.doc.slice(0, 30_000)}`,
    shape: LISTING_SHAPE.replace('"checks"', '"keywords":["WORD"],"checks"'),
    check: (v) => {
      if (!v?.youtube || !v.instagram) return "youtube and instagram are required";
      if (!str(v.youtube.title) || v.youtube.title.length > 100) return "youtube.title is required and must be under 100 characters";
      if (!str(v.youtube.description) || v.youtube.description.length > 4900) return "youtube.description is required (under 4900 characters)";
      if (!str(v.instagram.caption) || v.instagram.caption.length > 2150) return "instagram.caption is required (under 2150 characters)";
      if ((v.youtube.tags ?? []).map(String).join(",").length > 500) return "the tags must be under 500 characters in total: drop the weakest";
      return null;
    },
  });
  if (!value.youtube.titles?.length) value.youtube.titles = [{ title: value.youtube.title, score: 0, why: "from your doc" }];
  const keywords = (value.keywords ?? []).map((k) => String(k).trim().toUpperCase()).filter((k) => /^[A-Z0-9_-]{2,30}$/.test(k));
  delete value.keywords;
  return { listing: normaliseListing(value), keywords, label };
}

// ------------------------------------------------------------------ resources

const RESOURCE_SHAPE = `{"resources":[{"keyword":"SECURE","name":"title of the guide","summary":"one line under the title",
"badge":"GITHUB GOLDMINE|SETUP GUIDE|PROMPT PACK|CHECKLIST|TEMPLATE|TOOL LIST","sourceNote":"Facts checked <date> against <main source>",
"kind":"prompt|guide|checklist|template|links","content":"the full resource in Markdown (format below)","link":"https://main official link or null"}]}`;

/** The layout of every resource page and PDF (Kalyan's guide format). */
const RESOURCE_FORMAT = `Markdown format (it becomes a page on aiwithkalyan.com and a PDF, so follow it exactly):
- Do NOT repeat the title, summary, badge or source note in content: they're shown above it.
- Sections are "## 1. ...", "## 2. ..." in order. For a setup / tool guide use:
  ## 1. What is it?  (2-4 sentences: what it is, who made it, licence/price/stars if checked, why it matters)
  then one callout tying it to the video, as a blockquote: "> **From the video:** ..."
  ## 2. How it works  (a short table or 3-6 bullets)
  ## 3. What you need  (a table: | Item | Details |)
  ## 4. Install  (numbered steps; every command in its own \`\`\`bash block, copied exactly from the official docs, indented 3 spaces under its step so the numbering keeps going)
  ## 5. Use it  (numbered steps; prompts to paste in their own \`\`\` blocks)
  ## 6. Tips  (bullets; a green tip callout as "> [!TIP] **Title.** text" when useful)
  ## 7. Your checklist  (task list: "- [ ] ...")
  ## Links  (bullets: official links you checked, then "More free resources: [aiwithkalyan.com](https://aiwithkalyan.com)")
- For a prompt pack: ## 1. What it does, ## 2. How to use it (steps), ## 3. The prompts (each in its own \`\`\` block
  with a "### " name above it; placeholders in [BRACKETS]), ## 4. Tips, ## Links.
- Inline code for file names, flags and short commands. Bold for the words that matter. Short sentences, simple English.
- Warnings (only test what you own, costs, risks) as a callout: "> [!WARNING] ...".`;

export async function writeResources(db: Database, p: { meta: PackageMeta; transcript: PackageTranscript; analysis: PackageAnalysis; feedback?: string; current?: PackageResource[] }) {
  if (!p.analysis.promises.length) return { resources: [] as PackageResource[], label: "none needed" };
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const { value, label } = await askJson<{ resources: PackageResource[] }>({
    db,
    kind: "research",
    task: "UPLOAD_PACKAGE_RESOURCES",
    system: `Make the resource for every promise in the video: the guide viewers get on aiwithkalyan.com (and as a PDF) when
they comment the keyword or click the link in the description. It must be EXACTLY what Kalyan promised (same thing, same
scope), complete and ready to use, written so a beginner can follow it: not a summary of the video. Use the transcript
for his exact steps, and check every command, setting, link, version, price and number on the web (the official README /
docs first) so it's current. Only real, checked links. Today is ${today}: sourceNote says what you checked it against.
badge: GITHUB GOLDMINE for an open-source repo, SETUP GUIDE, PROMPT PACK, CHECKLIST, TEMPLATE or TOOL LIST.

${RESOURCE_FORMAT}`,
    user: `${p.feedback && p.current ? `Rewrite these resources. Fix exactly these problems:\n${p.feedback}\n\nCurrent:\n${JSON.stringify(p.current)}\n\n` : ""}Promises:\n${p.analysis.promises.map((x) => `- ${x.keyword} at ${clock(x.at)}: "${x.promised}"`).join("\n")}

Video summary: ${p.analysis.summary}
Mentioned: ${p.analysis.mentions.map((m) => m.name + (m.url ? ` (${m.url})` : "")).join(", ") || "nothing"}

Transcript:
${timedTranscript(p.transcript, 50_000)}${p.meta.notes ? `\n\nKalyan's notes: ${p.meta.notes}` : ""}`,
    shape: RESOURCE_SHAPE,
    check: (v) => {
      if (!arr(v?.resources)) return "resources must be a list";
      for (const pr of p.analysis.promises) {
        const r = v.resources.find((x) => String(x?.keyword).toUpperCase() === pr.keyword);
        if (!r) return `missing the resource for ${pr.keyword}`;
        if (!str(r.name) || !str(r.content) || r.content.length < 400) return `the ${pr.keyword} resource needs a name and full content (it's too short)`;
        if (!/^##\s/m.test(r.content)) return `the ${pr.keyword} resource must use the "## 1. ..." sections`;
      }
      return null;
    },
  });
  const old = new Map((p.current ?? []).map((r) => [r.keyword, r]));
  const resources = value.resources
    .map((r) => {
      const keyword = String(r.keyword).toUpperCase().replace(/[^A-Z0-9]/g, "");
      return {
        keyword,
        name: r.name.trim(),
        kind: r.kind || "guide",
        content: r.content.trim(),
        link: r.link && /^https:\/\//.test(r.link) ? r.link : null,
        summary: str(r.summary) ? r.summary!.trim().slice(0, 300) : null,
        badge: str(r.badge) ? r.badge!.trim().toUpperCase().slice(0, 40) : null,
        sourceNote: str(r.sourceNote) ? r.sourceNote!.trim().slice(0, 300) : null,
        // Keep the page address the description already links to.
        slug: old.get(keyword)?.slug ?? null,
      };
    })
    .filter((r) => p.analysis.promises.some((x) => x.keyword === r.keyword));
  return { resources, label };
}

// ------------------------------------------------------------------ review

export interface ReviewResult {
  pass: boolean;
  score: number;
  problems: string[];
}

const REVIEW_SHAPE = `{"pass":true|false,"score":0-100,"problems":["specific, fixable problem"]}`;

const REVIEW_FOCUS: Record<"analysis" | "youtube" | "instagram" | "resources", string> = {
  analysis: "Is the summary right? Are ALL 'comment WORD' promises found, with the right keyword and what was promised? Are chapter times real moments in the transcript?",
  youtube: "Titles: honest (the video delivers it), under the length limit, strong. Description: short; a hook; every promised resource linked to its aiwithkalyan.com page (no setup steps, commands, prompts or code in the description); chapters match the transcript; no invented links/facts. Tags: relevant search phrases people really type. Hashtags relevant. Pinned comment present.",
  instagram: "Caption: strong hook, the comment-keyword DM offer matches the promise, hashtags relevant, cover text max 5 words.",
  resources: "Each resource is EXACTLY what was promised in the video, complete (not a summary), correct, beginner-friendly, ready to use, in the guide format (numbered ## sections, What is it / What you need / Install / Use it / Tips / checklist / Links, or the prompt-pack format). Commands/settings/links look right and current. Nothing invented.",
};

/** Everything must score at least this before it's shown as passed. */
export const PASS_SCORE = 90;

/** A separate reviewer (the research model, which can check the web) grades one part. Pass = score ≥ 90 and no serious problem. */
export async function reviewPart(db: Database, p: { part: keyof typeof REVIEW_FOCUS; data: unknown; transcript: PackageTranscript; analysis?: PackageAnalysis | null }) {
  const { value } = await askJson<ReviewResult>({
    db,
    kind: "research",
    task: `UPLOAD_PACKAGE_REVIEW_${p.part.toUpperCase()}`,
    system: `You are the strict reviewer of an upload package, not its writer. Check one part against the transcript (the
source of truth) and the rules. ${REVIEW_FOCUS[p.part]} pass only if score ≥ 90 and nothing is wrong or missing. Be strict: 90+ means ready to post as it is. List each
problem so the writer can fix it; no praise.`,
    user: `Part: ${p.part}\n${JSON.stringify(p.data)}\n\n${p.analysis && p.part !== "analysis" ? `Analysis:\n${JSON.stringify(p.analysis)}\n\n` : ""}Transcript:\n${timedTranscript(p.transcript, 40_000)}`,
    shape: REVIEW_SHAPE,
    check: (v) => (typeof v?.pass === "boolean" && typeof v.score === "number" && arr(v.problems) ? null : "pass, score and problems are required"),
  });
  value.problems = value.problems.map(String).filter(Boolean);
  value.pass = value.pass && value.score >= PASS_SCORE;
  return value;
}

// ------------------------------------------------------------------ thumbnails & covers

/** A top-performing video on the same topic, whose thumbnail the planner studies. */
export interface ThumbReference {
  title: string;
  channel: string;
  views: number;
  /** Views per hour vs the channel's normal (2 = twice its normal). */
  vsNormal: number;
  isShort: boolean;
  url: string;
  /** The thumbnail as a data: URL. */
  thumb: string;
}

export type ImageLayout = "face-right" | "face-left" | "face-center";

export interface ToolMention {
  /** "Kimi", "Claude", "ChatGPT". */
  name: string;
  /** Official website, e.g. "kimi.com". */
  domain: string | null;
}

/** The storytelling mechanism a concept uses (Kalyan's Thumbnail Director, docs/THUMBNAIL_DIRECTOR.md). */
export type ThumbMechanism = "conflict" | "reveal" | "transformation" | "proof" | "metaphor" | "reaction";

export interface ImageIdea {
  kind: "thumbnail" | "cover";
  /** Short concept name, e.g. "THE CHALLENGER". */
  concept: string;
  mechanism: ThumbMechanism;
  /** What the viewer wants to know after seeing it. */
  curiosity: string;
  /** What in the video backs the picture's claim (bold but true). */
  evidence: string;
  /** REAL PROOF: a frame of the video (seconds) shown on the thumbnail as a real screenshot card, or null. */
  proofAt: number | null;
  /** The creative scene: what Kalyan is doing with the tools (e.g. a tug of war between two icons). */
  scene: string;
  /** Tool names whose real logos appear in this picture (from the package's tool list). */
  icons: string[];
  /** Where the words go in the scene, kept empty by the image model. */
  textArea: "top" | "left" | "right";
  /** face-center: 1-2 giant words behind his head ("MASTER", "SOCIAL MEDIA"). */
  bigWord: string | null;
  /** face-right / face-left: the hook next to the face, 2-5 words. Drawn by the site with a real font. */
  text: string;
  /** A small slanted label: "WHO WINS?", "FULL TUTORIAL", "THE TRUTH". */
  tag: string | null;
  /** A hand-drawn arrow from the words to the subject. */
  arrow: boolean;
  /** One word of `text` drawn in the accent colour. */
  highlight: string | null;
  layout: ImageLayout;
  /** Which face photo (index) shows the right expression; null = no face. */
  face: number | null;
  /** "#RRGGBB" for the highlighted word. */
  accent: string;
  /** Brief for the image model: the BACKGROUND only (no people, no text). */
  background: string;
  /** Which video frame to use as the scene reference (seconds). */
  frameAt: number | null;
  /** Which top-creator pattern it borrows, in a few words. */
  why: string;
}

const IDEAS_SHAPE = `{"study":["what the top thumbnails on this topic do: 3-6 short points"],
"video":{"surprise":"what is genuinely surprising","mainCharacter":"who or what","tension":"conflict / transformation / breakthrough / result in the video","reasonToClick":"the strongest reason"},
"tools":[{"name":"Kimi","domain":"kimi.com"}],
"ideas":[{"kind":"thumbnail|cover","concept":"THE CHALLENGER","mechanism":"conflict|reveal|transformation|proof|metaphor|reaction",
"curiosity":"what the viewer wants to know","evidence":"what in the video backs the claim (moment + time)","proofAt":seconds of a real frame to show as a screenshot card, or null,
"scene":"the creative scene with Kalyan and the tools","icons":["Kimi"],"textArea":"top|left|right","layout":"face-center|face-right|face-left","bigWord":"1-2 giant words or null",
"text":"2-5 word hook","highlight":"ONE word of text or null","tag":"short slanted label or null","arrow":true|false,
"face":photo index or null,"accent":"#RRGGBB","background":"background-only brief","frameAt":seconds or null,"why":"which pattern it uses"}]}`;

/**
 * Plans the pictures like the best creators on the topic do: it studies the thumbnails of the top-performing
 * videos first, then writes the most clickable (but honest) hook text, picks the face photo with the right
 * expression and a background. The face and text are added by the site afterwards, so the AI only makes the
 * background and Kalyan's real face is never redrawn.
 */
export async function planImages(
  db: Database,
  p: {
    meta: PackageMeta;
    analysis: PackageAnalysis;
    title: string;
    coverText: string;
    frames: { at: number; dataUrl: string }[];
    /** Small previews of his face photos, in index order. */
    faces: string[];
    refs: ThumbReference[];
    /** Screenshots of thumbnails Kalyan likes (his style board). */
    styleBoard?: string[];
    feedback?: string;
    /** The YouTube description and the timed transcript, so the concepts come from what the video really says. */
    description?: string;
    transcript?: PackageTranscript | null;
  },
): Promise<{ study: string[]; video: Record<string, string> | null; tools: ToolMention[]; ideas: ImageIdea[] }> {
  const covers = p.meta.platforms.includes("instagram") ? 2 : 0;
  const board = p.styleBoard ?? [];
  const images = [...board, ...p.refs.map((r) => r.thumb), ...p.frames.map((f) => f.dataUrl), ...p.faces];
  let n = 0;
  const list = (label: string, items: string[]) => items.map((t) => `#${n++} ${label}: ${t}`).join("\n");
  const boardLines = list("KALYAN'S STYLE BOARD", board.map((_, i) => `screenshot ${i + 1} (many thumbnails he likes)`));
  const refLines = list("TOP VIDEO", p.refs.map((r) => `"${r.title}" by ${r.channel}, ${r.views.toLocaleString("en")} views, ${r.vsNormal.toFixed(1)}x their normal${r.isShort ? " (Short)" : ""}`));
  const frameLines = list("FRAME", p.frames.map((f) => `at ${clock(f.at)}`));
  const faceLines = list("FACE PHOTO", p.faces.map((_, i) => `photo ${i}`));
  const { value } = await askJson<{ study: string[]; video?: Record<string, string>; tools?: ToolMention[]; ideas: ImageIdea[] }>({
    db,
    kind: "writing",
    task: "UPLOAD_PACKAGE_IMAGE_IDEAS",
    system: `You are the senior Thumbnail Creative Director for AI with Kalyan: visual storyteller, packaging strategist,
asset researcher and designer. Plan 3 YouTube thumbnails (16:9) and ${covers} Instagram Reel covers (9:16) at the level of the
best tech / AI creators. Don't decorate the title: turn the video's most interesting idea into a VISUAL STORY that makes
people click. Every video gets its own concept, composition and palette: never one generic AI template.

1. UNDERSTAND THE VIDEO first (summary, moments, frames): what is genuinely surprising, what problem it solves, who or
   what is the main character, is there a conflict / transformation / breakthrough / comparison / unexpected result,
   what evidence the video shows, and the strongest reason to click. The video is the source of truth.
2. STUDY the attached top-performing thumbnails on this topic (views listed) and Kalyan's style board: main visual story,
   subject size and position, typography, lighting and contrast, curiosity gap, expression, logos, how the thumbnail
   adds to the title, why it reads at a tiny size. Adapt techniques, never copy one.
3. THREE GENUINELY DIFFERENT STORIES (not colour variations). For each pick the mechanism that fits the content:
   conflict = a meaningful rivalry / challenge / disruption (e.g. the new tool cracking an old one's logo);
   reveal = something surprising or hidden the viewer wants explained;
   transformation = before → after, input → output, problem → solution;
   proof = a REAL result from the video (frame, interface, code, number) as the hero;
   metaphor = a cinematic analogy that makes a technical idea instantly clear;
   reaction = Kalyan's natural, expressive reaction to the thing.
   Don't force every idea into a battle or a shocked face. Use at least 2 different mechanisms across the 3 thumbnails.
4. BOLD BUT TRUE: dramatic packaging is wanted ("DESTROYED", a cracking logo, a showdown) ONLY when the video really
   delivers it (a real comparison, a real result). Never promise a result, comparison or feature the video doesn't have;
   evidence must name the moment that backs each claim.
5. REAL ASSETS ONLY: tool logos are the real ones (found by the site); proof uses a real frame of the video (proofAt), put
   on the picture by the site as a screenshot card: never ask the image model to draw an interface, code, chart or number.
   Don't show another real person or imply their endorsement.
6. ART DIRECTION: one strong focal point, large recognisable subjects, purposeful dramatic light, clear separation from the
   background, foreground / middle / background depth, a palette chosen for THIS topic, deliberate empty space for words.
   Avoid: generic glowing robots and circuit boards, random floating logos, crowded layouts, tiny screenshots, too many
   arrows / glows / gradients, template-looking type. Words: 1-5 powerful ones that ADD to the title, never repeat it.
7. COVERS: art-direct each Reel cover as its own vertical story (not a crop of a thumbnail).

Kalyan's STYLE (his style board is attached first): his face big with a real expression (shocked, serious, excited,
smirk), a giant word behind his head, glossy 3D app icons of the tools, cinematic light with rim light, very few words in
a heavy condensed font, sometimes a small slanted tag ("WHO WINS?", "THE TRUTH") or a hand-drawn arrow.
Fields:
- video (once): your read of the video (step 1).
- concept: a short name ("THE CHALLENGER", "THE REVEAL", "THE PROOF"). mechanism: one of the six. curiosity: the question
  in the viewer's head. evidence: the moment in the video (with its time) that backs the picture.
- proofAt: for a proof idea (or any idea where a real result helps), the seconds of the frame that shows the real result
  clearly; the site puts it on the thumbnail as a tilted screenshot card next to the words. null otherwise. Thumbnails only.
- tools (once, for the whole package): every AI tool / app / brand the video is about, with its official website.
  Their REAL logos are found by the site and given to the image model as glossy 3D app icons.
- scene: the concept as a creative, story-telling scene with Kalyan DOING something with the tools, the way top creators do:
  e.g. Claude vs ChatGPT → "Kalyan in the middle, straining in a tug of war, a thick rope between a giant glossy 3D Claude
  icon on the left and a ChatGPT icon on the right"; a Kimi tutorial → "Kalyan holding a floating glossy 3D Kimi icon
  above his open palm, looking at the camera with a confident smirk"; a warning → "Kalyan shocked, hands on his head, a
  cracked laptop leaking red code". Say his pose, expression, where he is, the icons' place, lighting, mood. Head and
  face large and sharp (at least a third of the picture's height), looking at the camera unless the idea needs otherwise.
- icons: which of the tools appear in this picture (names exactly as in tools).
- textArea: where the words go (kept empty in the scene): "top" for face-center ideas, else the side opposite his face.
- layout: face-center = giant bigWord behind his head + tag over his chest (the most common in his style; use it for
  at least one thumbnail and for covers). face-right / face-left = the hook text on the other side (+ tag, arrow).
- bigWord: for face-center, 1-2 words, max 14 letters (the topic, the tool's name or a power word). null otherwise.
- text: for side layouts the hook, 2-5 words; for face-center a 2-4 word alternative (used if there is no tag).
  Curiosity or a strong claim the video really delivers. Never the title word for word. Plain words.
- highlight: the one word of text that carries the punch (drawn in the accent colour), or null.
- tag: a 1-3 word label (e.g. "WHO WINS?", "FULL TUTORIAL", "THE TRUTH", "FREE", "IN 5 MINUTES"), or null.
- arrow: true when an arrow from the words to the icon/result helps (side layouts only).
- face: the index of the face photo (0-${Math.max(0, p.faces.length - 1)}) whose expression fits the idea${p.faces.length ? "" : " (no photos yet: null)"}. His real photo is
  placed on the picture by the site; never ask the image model to draw a person.
- accent: a bold colour for the tag, highlight and rim light (yellow #FFD400, red #FF3B30, green #22C55E, cyan…).
- background: a brief for the image model of the BACKGROUND ONLY: a dark cinematic scene with the topic's tools as big
  glossy 3D app icons (floating, tilted, lit, with reflections) or the key object/result, depth of field, rim light,
  bold accent colours. No people, no faces, no hands, no text, letters or numbers. Keep the area where his head goes
  (the centre for face-center, else his side) darker and simple.
- frameAt: the video frame that best shows the topic (used as a reference for the background), or null.
- why: which top-creator pattern it uses, in a few words.`,
    user: `Video title: ${p.title}\nCover text idea: ${p.coverText}\nSummary: ${p.analysis.summary}
Takeaways: ${p.analysis.takeaways.join("; ") || "none"}
Key moments: ${p.analysis.keyMoments.map((m) => `${clock(m.at)} ${m.label}`).join("; ") || "none"}${p.description ? `\nYouTube description:\n${p.description.slice(0, 1500)}` : ""}${p.transcript ? `\nTranscript (timed):\n${timedTranscript(p.transcript, 8000)}` : ""}
Striking moments: ${p.analysis.thumbnailMoments.map((m) => `${clock(m.at)} ${m.why}`).join("; ") || "none"}

Attached pictures, in order:
${[boardLines, refLines, frameLines, faceLines].filter(Boolean).join("\n") || "none"}${p.refs.length ? "" : "\n(No top videos could be found for this topic: use what works for AI/tech tutorials on YouTube.)"}${p.feedback ? `\n\nKalyan's feedback on the last set: ${p.feedback}` : ""}`,
    shape: IDEAS_SHAPE,
    images,
    check: (v) => {
      if (!arr(v?.ideas)) return "ideas must be a list";
      const t = v.ideas.filter((i) => i?.kind === "thumbnail").length;
      const c = v.ideas.filter((i) => i?.kind === "cover").length;
      if (t < 3 || c < covers) return `give 3 thumbnails and ${covers} covers`;
      const kinds = new Set(v.ideas.filter((i) => i?.kind === "thumbnail").map((i) => i.mechanism));
      if (kinds.size < 2) return "use at least 2 different mechanisms across the 3 thumbnails (they must be different stories)";
      for (const i of v.ideas) {
        if (!str(i.background) || !str(i.scene)) return "every idea needs a scene and a background";
        if (!str(i.concept) || !str(i.evidence)) return "every idea needs a concept name and the evidence from the video that backs it";
        if (!str(i.text) && !str(i.bigWord)) return "every idea needs text or a bigWord";
        if (str(i.text) && i.text.trim().split(/\s+/).length > 6) return `"${i.text}" is too long: 2-5 words`;
        if (str(i.bigWord) && i.bigWord!.replace(/\s/g, "").length > 16) return `bigWord "${i.bigWord}" is too long: 1-2 short words`;
      }
      return null;
    },
  });
  const MECHANISMS: ThumbMechanism[] = ["conflict", "reveal", "transformation", "proof", "metaphor", "reaction"];
  const clean = (i: ImageIdea): ImageIdea => ({
    kind: i.kind,
    concept: str(i.concept) ? i.concept.trim().slice(0, 60) : "",
    mechanism: MECHANISMS.includes(i.mechanism) ? i.mechanism : "reaction",
    curiosity: str(i.curiosity) ? i.curiosity.trim() : "",
    evidence: str(i.evidence) ? i.evidence.trim() : "",
    proofAt: i.kind === "thumbnail" && typeof i.proofAt === "number" && i.proofAt >= 0 ? i.proofAt : null,
    scene: str(i.scene) ? i.scene.trim() : "",
    icons: arr(i.icons) ? i.icons.map(String).filter(Boolean).slice(0, 3) : [],
    textArea: i.kind === "cover" || i.layout === "face-center" ? "top" : i.textArea === "left" || i.textArea === "right" ? i.textArea : i.layout === "face-left" ? "right" : "left",
    bigWord: str(i.bigWord) ? i.bigWord!.trim() : null,
    text: str(i.text) ? i.text.trim() : "",
    tag: str(i.tag) ? i.tag!.trim().slice(0, 24) : null,
    arrow: i.arrow === true,
    highlight: str(i.highlight) ? i.highlight!.trim() : null,
    layout: i.kind === "cover" ? "face-center" : i.layout === "face-left" || i.layout === "face-center" ? i.layout : "face-right",
    face: typeof i.face === "number" && i.face >= 0 && i.face < p.faces.length ? Math.floor(i.face) : p.faces.length ? 0 : null,
    accent: /^#[0-9a-f]{6}$/i.test(String(i.accent ?? "")) ? i.accent : "#FFD400",
    background: i.background.trim(),
    frameAt: typeof i.frameAt === "number" ? i.frameAt : null,
    why: str(i.why) ? i.why : "",
  });
  const ideas = value.ideas.filter((i) => i.kind === "thumbnail").slice(0, 3).concat(value.ideas.filter((i) => i.kind === "cover").slice(0, covers)).map(clean);
  const tools = (arr(value.tools) ? value.tools : [])
    .filter((t) => str(t?.name))
    .map((t) => ({ name: t.name.trim(), domain: str(t.domain) ? t.domain!.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "") : null }))
    .slice(0, 8);
  const video = value.video && typeof value.video === "object" ? Object.fromEntries(Object.entries(value.video).map(([k, v]) => [k, String(v)])) : null;
  return { study: arr(value.study) ? value.study.map(String).filter(Boolean).slice(0, 6) : [], video, tools, ideas };
}

/** The image model makes only the background; the face and the words are added on top by the site. */
export async function makeBackground(db: Database, idea: ImageIdea, frame: string | null) {
  const where = idea.layout === "face-center" ? "in the centre" : idea.layout === "face-left" ? "on the left" : "on the right";
  const words = idea.layout === "face-center" ? "across the top" : idea.layout === "face-left" ? "on the right" : "on the left";
  const prompt = `${idea.background}

This is the BACKGROUND of a ${idea.kind === "thumbnail" ? "YouTube thumbnail (16:9)" : "Instagram Reel cover (9:16)"} in the style of top tech YouTubers: dark
cinematic scene, glossy 3D app icons or objects with reflections and rim light, depth of field, bold saturated accent
colours, high contrast, crisp. Do NOT draw any people, faces, hands, text, letters or numbers. A person will be placed
${where} and big words ${words}, so keep those areas darker and simple; put the icons/objects around them.${frame ? " The attached frame from the video shows the topic: use it as a reference for what to show, not as a photo to copy." : ""}`;
  return generateImageRouted(await loadImageRoutes(db), { prompt, aspect: idea.kind === "thumbnail" ? "landscape" : "portrait", references: frame ? [frame] : [] });
}

/**
 * The creative scene with Kalyan in it: the image model draws him from his face photos, with the tools' real logos
 * (given as glossy 3D icons). The words are added by the site afterwards, so the model leaves `textArea` empty.
 */
export async function makeScene(db: Database, idea: ImageIdea, refs: { faces: string[]; icons: { name: string; image: string }[]; frame: string | null }) {
  const area = idea.textArea === "top" ? "the top third" : `the ${idea.textArea} 45%`;
  const nFaces = refs.faces.length;
  const prompt = `${idea.scene}

A ${idea.kind === "thumbnail" ? "YouTube thumbnail (16:9)" : "Instagram Reel cover (9:16)"} in the style of top tech YouTubers: photorealistic, dark
cinematic background, rim light, depth of field, bold saturated colours (accent ${idea.accent}), high contrast, crisp.
THE PERSON: the man in the first ${nFaces} reference photo${nFaces === 1 ? "" : "s"} is Kalyan. Keep his face EXACTLY as in the photos: same face shape,
eyes, eyebrows, nose, lips, beard, skin tone, hairline and hair. Do not beautify, slim, age or change him. Only his pose,
hands, clothes and expression follow the scene (expression: ${idea.why || "as the scene says"}). His face is large and sharp.
THE LOGOS: ${refs.icons.length ? `the next ${refs.icons.length} reference image${refs.icons.length === 1 ? " is" : "s are"} the real logo${refs.icons.length === 1 ? "" : "s"} of ${refs.icons.map((i) => i.name).join(", ")} as glossy 3D app icons: show them exactly (same symbol, same colours), as big shiny 3D objects in the scene.` : "none."}
Keep ${area} free of objects (dark, simple): big words are added there later. Do NOT write any text, letters or numbers anywhere.${refs.frame ? " The last reference is a frame from the video: use it only to understand the topic." : ""}`;
  return generateImageRouted(await loadImageRoutes(db), {
    prompt,
    aspect: idea.kind === "thumbnail" ? "landscape" : "portrait",
    references: [...refs.faces, ...refs.icons.map((i) => i.image), ...(refs.frame ? [refs.frame] : [])],
  });
}

export interface SceneCheck {
  /** 0-100: is it clearly the same person as in the photos? */
  sameFace: number;
  logosOk: boolean;
  problems: string[];
}

/** The strict face check: a picture where Kalyan's face changed (or a logo is wrong) is thrown away. */
export async function checkScene(db: Database, p: { image: string; faces: string[]; icons: { name: string; image: string }[] }): Promise<SceneCheck> {
  const { value } = await askJson<SceneCheck>({
    db,
    kind: "writing",
    task: "UPLOAD_PACKAGE_FACE_CHECK",
    system: `You are a strict identity checker for thumbnails. The FIRST image is a generated thumbnail. The next ${p.faces.length} are real
photos of Kalyan${p.icons.length ? `, then the real logos of ${p.icons.map((i) => i.name).join(", ")}` : ""}. Compare the man in the thumbnail with the real photos feature
by feature: face shape, eyes, eyebrows, nose, lips, beard, skin tone, hairline, hair, age. sameFace 0-100: 95+ = clearly the
same man, 80 = similar but something changed, below 70 = a different-looking person. Be strict: any change a viewer who
knows him would notice is below 85. logosOk: every logo in the thumbnail matches its real logo (shape and colours); true
if no logo was expected. problems: what changed or looks wrong (also AI glitches: extra fingers, warped hands, text).`,
    user: "Check the thumbnail.",
    shape: `{"sameFace":0-100,"logosOk":true|false,"problems":["..."]}`,
    images: [p.image, ...p.faces, ...p.icons.map((i) => i.image)],
    needsImages: true,
    check: (v) => (typeof v?.sameFace === "number" && typeof v.logosOk === "boolean" ? null : "sameFace and logosOk are required"),
  });
  value.problems = arr(value.problems) ? value.problems.map(String) : [];
  return value;
}

const IMAGE_REVIEW_SHAPE = `{"scores":[{"index":0,"rubric":{"story":0-25,"curiosity":0-25,"truth":0-20,"mobile":0-15,"design":0-15},"score":0-100,
"reject":null or "misleading claim|fake asset|face changed|unreadable: what exactly","notes":["specific, fixable problem"]}],
"best":{"thumbnail":index,"cover":index or null},"why":"what makes the best thumbnail work, in one sentence"}`;

export interface ImageReview {
  scores: { index: number; score: number; rubric?: Record<string, number>; reject?: string | null; notes: string[] }[];
  best: { thumbnail: number; cover: number | null };
  why?: string;
}

/**
 * The editorial review (Kalyan's Thumbnail Director rubric): visual storytelling 25, curiosity 25, truth / match with the
 * video 20, mobile readability 15, design 15. A misleading claim, fake asset, changed face or unreadable words is
 * rejected (score 0) whatever else it scores.
 */
export async function reviewImages(
  db: Database,
  p: { title: string; images: { kind: string; dataUrl: string; concept?: string; evidence?: string }[]; summary?: string },
): Promise<ImageReview> {
  const { value } = await askJson<ImageReview>({
    db,
    kind: "writing",
    task: "UPLOAD_PACKAGE_REVIEW_IMAGES",
    system: `You are the strict editorial reviewer of AI with Kalyan's YouTube thumbnails and Instagram Reel covers. For each
picture, view it at full size AND imagine it at phone feed size. Check: is the story understood in one second; does it
create curiosity without giving everything away; does it match the title and what the video really shows (the concept's
evidence is given); is the hero visual instantly recognisable; are the logos real and right; are screenshots and claims
truthful; does Kalyan still look like himself; are the words spelled right, readable and not cropped; does it feel premium
and original (not a generic AI template); is there enough contrast on a phone; AI glitches (extra fingers, warped text,
melted faces).
Score with this rubric: story 0-25 (visual storytelling), curiosity 0-25 (click appeal), truth 0-20 (authentic, matches
the video), mobile 0-15 (readable small), design 0-15 (distinctive, premium). score = the sum.
reject: set it (and score 0) for a misleading claim, a fake asset (made-up interface, chart, number or logo), a changed or
distorted face, or unreadable / misspelled words, whatever the rest scores. Else null.
Be strict: 90+ only when it's ready to post as it is. Notes: specific, fixable problems only. Pick the best thumbnail and
the best cover (never a rejected one if another exists) and say in "why" what makes the best thumbnail work. The score is
your editorial judgment, not a predicted click rate.`,
    user: `Title: ${p.title}${p.summary ? `\nWhat the video shows: ${p.summary}` : ""}
Images attached in order:
${p.images.map((im, i) => `${i} = ${im.kind}${im.concept ? `, concept "${im.concept}"` : ""}${im.evidence ? `, backed by: ${im.evidence}` : ""}`).join("\n")}`,
    shape: IMAGE_REVIEW_SHAPE,
    images: p.images.map((im) => im.dataUrl),
    needsImages: true,
    check: (v) => (arr(v?.scores) && v.best && typeof v.best.thumbnail === "number" ? null : "scores and best are required"),
  });
  for (const s of value.scores) {
    s.notes = arr(s.notes) ? s.notes.map(String) : [];
    if (str(s.reject)) {
      s.notes.unshift(`Rejected: ${s.reject}`);
      s.score = 0;
    } else s.reject = null;
  }
  return value;
}
