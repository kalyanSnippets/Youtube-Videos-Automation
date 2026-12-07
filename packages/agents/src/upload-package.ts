import { eq } from "drizzle-orm";
import { generateRouted, hermesImage, hermesImageRoute } from "@yaos/ai-providers";
import { schema, type Database } from "@yaos/database";
import type {
  PackageAnalysis,
  PackageContent,
  PackagePromise,
  PackageResource,
  PackageTranscript,
} from "@yaos/database";
import { parseJsonLoose } from "./parse-json";
import { loadRoutes, type TaskKind } from "./routes";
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

function listingRules(meta: PackageMeta) {
  const short = meta.format === "short";
  return `Write the ready-to-post listing.
YouTube:
- titles: 5 options, best first, scored 0-100 for click-through AND honesty. ${short ? "Under 60 characters; Shorts titles are punchy." : "Under 70 characters."}
  Viral but true: curiosity, a clear payoff, numbers or names when the video has them. title = the best one.
- description: first two lines hook and say what they'll get. Then, for every promise: "Comment <KEYWORD> and I'll
  send you <the resource>" (exactly the promise), and right after the offers one line:
  "Or get it free on my website: [RESOURCE_LINK]" (write [RESOURCE_LINK] exactly; the app puts the link to the video's
  page on aiwithkalyan.com there). NEVER put a link to the resource itself (no Google Docs, Drive, Notion, GitHub gists or
  file links for the resource). Then key points, the official sites of tools mentioned (only real ones),
  ${short ? "no chapters" : "the chapters as timestamps (0:00 first)"}, and 3 hashtags at the very end.
- tags: 10-20 search phrases (no #). hashtags: 3-5 for YouTube.${short ? " Include #shorts." : ""}
- pinnedComment: friendly, repeats the comment keyword offer, ends with one question to start replies.
- chapters: ${short ? "empty list" : "from the analysis, adjusted to the transcript"}.
Instagram (${meta.platforms.includes("instagram") ? "this video is also posted as a Reel" : "write it anyway; he may post it later"}):
- caption: hook line, 2-4 short value lines, "Comment <KEYWORD> and I'll DM you <the resource>", then a line break and
  the hashtags. hashtags: 8-15, niche first. coverText: the words on the Reel cover, max 5 words.
checks: anything uncertain (a name you're unsure how to spell, a claim to verify, a link to add).`;
}

function checkListing(v: Listing, promises: PackagePromise[]): string | null {
  if (!v?.youtube || !v.instagram) return "youtube and instagram are required";
  if (!str(v.youtube.title) || !arr(v.youtube.titles) || v.youtube.titles.length < 3) return "give at least 3 titles and pick one";
  if (v.youtube.title.length > 100) return "the YouTube title must be under 100 characters";
  if (!str(v.youtube.description) || v.youtube.description.length > 4900) return "the description is required and must be under 4900 characters";
  if (!str(v.instagram.caption) || v.instagram.caption.length > 2150) return "the Instagram caption is required and must be under 2150 characters";
  if (promises.length && !v.youtube.description.includes("[RESOURCE_LINK]")) return "the description must have the line with [RESOURCE_LINK] (the website link for the resource)";
  if (/docs\.google|drive\.google|notion\.(so|site)|gist\.github|dropbox\.com/i.test(v.youtube.description)) return "the description must not link to the resource itself: use [RESOURCE_LINK] only";
  if ((v.youtube.tags ?? []).map(String).join(",").length > 480) return "the tags must be under 480 characters in total";
  if ((v.instagram.hashtags ?? []).length > 30) return "Instagram allows at most 30 hashtags";
  if ((v.instagram.coverText ?? "").trim().split(/\s+/).length > 5) return "the cover text must be 5 words or fewer";
  for (const p of promises) {
    if (!v.youtube.description.toUpperCase().includes(p.keyword)) return `the description must tell viewers to comment ${p.keyword}`;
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

export async function writeListing(db: Database, p: { meta: PackageMeta; transcript: PackageTranscript; analysis: PackageAnalysis; feedback?: string; current?: Listing }) {
  const { value, label } = await askJson<Listing>({
    db,
    kind: "writing",
    task: "UPLOAD_PACKAGE_LISTING",
    system: listingRules(p.meta),
    user: `${p.feedback && p.current ? `Rewrite this listing. Fix exactly these problems and keep what's good:\n${p.feedback}\n\nCurrent listing:\n${JSON.stringify(p.current)}\n\n` : ""}Analysis:\n${JSON.stringify(p.analysis)}\n\nTranscript:\n${timedTranscript(p.transcript, 40_000)}${p.meta.notes ? `\n\nKalyan's notes: ${p.meta.notes}` : ""}${await channelNotes(db)}`,
    shape: LISTING_SHAPE,
    check: (v) => checkListing(v, p.analysis.promises),
  });
  return { listing: normaliseListing(value), label };
}

// ------------------------------------------------------------------ resources

const RESOURCE_SHAPE = `{"resources":[{"keyword":"SECURE","name":"short title","kind":"prompt|guide|checklist|template|links",
"content":"the full resource in Markdown","link":"https://... or null"}]}`;

export async function writeResources(db: Database, p: { meta: PackageMeta; transcript: PackageTranscript; analysis: PackageAnalysis; feedback?: string; current?: PackageResource[] }) {
  if (!p.analysis.promises.length) return { resources: [] as PackageResource[], label: "none needed" };
  const { value, label } = await askJson<{ resources: PackageResource[] }>({
    db,
    kind: "research",
    task: "UPLOAD_PACKAGE_RESOURCES",
    system: `Make the resource for every promise in the video: the file viewers get when they comment the keyword.
It must be EXACTLY what Kalyan promised (same thing, same scope), complete and ready to use, written so a beginner can
follow it: not a summary of the video. Use the transcript for his exact steps, and check commands, settings, links and
versions on the web so they're current. kind "prompt" when it's text they paste into an AI (put the prompt itself,
ready to copy); "guide"/"checklist"/"template"/"links" otherwise. Start the content with a one-line intro in Kalyan's
voice, then the resource. Use only real, checked links.`,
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
        if (!str(r.name) || !str(r.content) || r.content.length < 200) return `the ${pr.keyword} resource needs a name and full content (it's too short)`;
      }
      return null;
    },
  });
  const resources = value.resources
    .map((r) => ({ ...r, keyword: String(r.keyword).toUpperCase().replace(/[^A-Z0-9]/g, ""), kind: r.kind || "guide", link: r.link && /^https:\/\//.test(r.link) ? r.link : null }))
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
  youtube: "Title: honest (the video delivers it), under the length limit, strong enough to win the click. Description: hook, every comment-keyword offer present and matching the promise, the [RESOURCE_LINK] line present when there are promises and NO other link to a resource, chapters match the transcript, no invented links/facts. Tags: relevant search phrases people really type. Hashtags relevant. Pinned comment present.",
  instagram: "Caption: strong hook, the comment-keyword DM offer matches the promise, hashtags relevant, cover text max 5 words.",
  resources: "Each resource is EXACTLY what was promised in the video, complete (not a summary), correct, beginner-friendly, ready to use. Commands/settings/links look right and current. Nothing invented.",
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

export interface ImageIdea {
  kind: "thumbnail" | "cover";
  text: string;
  prompt: string;
  /** Which video frame to use as the scene reference (seconds). */
  frameAt: number | null;
}

const IDEAS_SHAPE = `{"ideas":[{"kind":"thumbnail|cover","text":"overlay text, max 4 words","prompt":"full image brief","frameAt":seconds or null}]}`;

export async function planImages(db: Database, p: { meta: PackageMeta; analysis: PackageAnalysis; title: string; coverText: string; frames: { at: number; dataUrl: string }[]; feedback?: string }) {
  const covers = p.meta.platforms.includes("instagram") ? 2 : 0;
  const { value } = await askJson<{ ideas: ImageIdea[] }>({
    db,
    kind: "writing",
    task: "UPLOAD_PACKAGE_IMAGE_IDEAS",
    system: `Plan the pictures: 3 YouTube thumbnails (16:9) and ${covers} Instagram Reel covers (9:16). Each is a different idea
(e.g. reaction + result, before/after, the tool's screen with a bold claim). Kalyan's face is in every one (his photos are
given to the image model), large, with a clear emotion matching the idea. Overlay text: max 4 words, huge, high contrast,
must not repeat the title word for word. One focal point, bold colours, readable at phone size, no clutter, no fake UI
or logos the video doesn't show. prompt: a full brief for the image model (scene, Kalyan's pose and expression, the
text and where it sits, colours, style), saying to keep his real face exactly. frameAt: the most useful frame time.`,
    user: `Title: ${p.title}\nCover text idea: ${p.coverText}\nSummary: ${p.analysis.summary}\nStriking moments: ${p.analysis.thumbnailMoments.map((m) => `${clock(m.at)} ${m.why}`).join("; ")}
Frames attached, at: ${p.frames.map((f) => clock(f.at)).join(", ")}${p.feedback ? `\n\nKalyan's feedback on the last set: ${p.feedback}` : ""}`,
    shape: IDEAS_SHAPE,
    images: p.frames.map((f) => f.dataUrl),
    check: (v) => {
      if (!arr(v?.ideas)) return "ideas must be a list";
      const t = v.ideas.filter((i) => i?.kind === "thumbnail").length;
      const c = v.ideas.filter((i) => i?.kind === "cover").length;
      if (t < 3 || c < covers) return `give 3 thumbnails and ${covers} covers`;
      return v.ideas.every((i) => str(i.prompt)) ? null : "every idea needs a prompt";
    },
  });
  return value.ideas.filter((i) => i.kind === "thumbnail").slice(0, 3).concat(value.ideas.filter((i) => i.kind === "cover").slice(0, covers));
}

export async function makeImage(idea: ImageIdea, references: string[]) {
  return hermesImage({
    prompt: `${idea.prompt}\n\nText on the image: "${idea.text}". ${idea.kind === "thumbnail" ? "YouTube thumbnail, 16:9, 1280x720." : "Instagram Reel cover, 9:16, 1080x1920, keep the text inside the middle square (the grid crops it)."} The first attached photos are Kalyan: keep his real face and likeness exactly.`,
    aspect: idea.kind === "thumbnail" ? "landscape" : "portrait",
    references,
  });
}

const IMAGE_REVIEW_SHAPE = `{"scores":[{"index":0,"score":0-100,"notes":["..."]}],"best":{"thumbnail":index,"cover":index or null}}`;

/** The reviewer looks at the finished pictures: readable at phone size, face clear, matches the title, no AI glitches. */
export async function reviewImages(db: Database, p: { title: string; images: { kind: string; dataUrl: string }[] }) {
  const { value } = await askJson<{ scores: { index: number; score: number; notes: string[] }[]; best: { thumbnail: number; cover: number | null } }>({
    db,
    kind: "writing",
    task: "UPLOAD_PACKAGE_REVIEW_IMAGES",
    system: `You review YouTube thumbnails and Instagram covers. Score each 0-100: text readable at phone size and spelled
right, the face clear with a real expression, one focal point, matches the title without repeating it, no AI glitches
(extra fingers, warped text, melted faces). Be strict: 90+ only when it's ready to post as it is. Notes: specific,
fixable problems only. Pick the best thumbnail and the best cover.`,
    user: `Title: ${p.title}\nImages attached in order: ${p.images.map((im, i) => `${i}=${im.kind}`).join(", ")}`,
    shape: IMAGE_REVIEW_SHAPE,
    images: p.images.map((im) => im.dataUrl),
    needsImages: true,
    check: (v) => (arr(v?.scores) && v.best && typeof v.best.thumbnail === "number" ? null : "scores and best are required"),
  });
  return value;
}
