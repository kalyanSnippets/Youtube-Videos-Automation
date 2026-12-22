import path from "node:path";
import { mkdir, rm } from "node:fs/promises";
import { and, asc, desc, eq, inArray, lt, or } from "drizzle-orm";
import sharp from "sharp";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import type { PackageLogEntry, PackageTranscript, ThumbnailJobVideo } from "@yaos/database";
import { analyseVideo, announceGate, PASS_SCORE } from "@yaos/agents";
import { makeImageSet, type ImagesResult } from "./packages/image-maker";
import { mediaDir, toJpeg } from "./packages/media";
import { setYouTubeThumbnail, ytToken } from "./packages/platforms";
import { sendAlbum, type NumberedImage } from "./packages/telegram-pictures";

/**
 * Thumbnail Studio: any YouTube link → 3 thumbnail concepts, made with Kalyan's Thumbnail Director guide (the same
 * picture maker as Upload Packages). Steps run in the background on the minute tick (VPS only):
 * queued (read the video: details, captions when it's his own video, real frames) → thinking (understand it) →
 * drawing (pictures, scored, one more set under 90) → ready (sent to Telegram). Nothing touches YouTube until he
 * presses "Set as YouTube thumbnail".
 */

export type ThumbnailJob = typeof schema.thumbnailJobs.$inferSelect;

export const JOB_STATUS: Record<string, string> = {
  queued: "Reading the video",
  thinking: "Understanding the video",
  drawing: "Making the thumbnails",
  ready: "Ready",
  failed: "Stopped: needs a look",
};
const WORKING = ["queued", "thinking", "drawing"];
const MAX_ATTEMPTS = 3;

export function youtubeIdFrom(input: string): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/live\/|\/embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1]! : null;
}

function jobDir(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("bad job id");
  return path.join(mediaDir(), "thumbnail-studio", id);
}

function siteLink(id: string) {
  return `${(process.env.SITE_URL ?? "").replace(/\/$/, "")}/thumbnails/${id}`;
}

function entry(step: string, message: string, ok = true): PackageLogEntry {
  return { at: new Date().toISOString(), step, message, ok };
}

async function save(id: string, patch: Partial<ThumbnailJob>, log?: PackageLogEntry) {
  const [row] = await db.select({ log: schema.thumbnailJobs.log }).from(schema.thumbnailJobs).where(eq(schema.thumbnailJobs.id, id));
  await db
    .update(schema.thumbnailJobs)
    .set({ ...patch, updatedAt: new Date(), ...(log ? { log: [...(row?.log ?? []), log].slice(-80) } : {}) })
    .where(eq(schema.thumbnailJobs.id, id));
}

export async function getJob(id: string) {
  await ensureSchemaPatches();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select().from(schema.thumbnailJobs).where(eq(schema.thumbnailJobs.id, id));
  return row ?? null;
}

export async function listJobs(limit = 40) {
  await ensureSchemaPatches();
  return db
    .select({
      id: schema.thumbnailJobs.id,
      youtubeId: schema.thumbnailJobs.youtubeId,
      title: schema.thumbnailJobs.title,
      status: schema.thumbnailJobs.status,
      appliedAt: schema.thumbnailJobs.appliedAt,
      createdAt: schema.thumbnailJobs.createdAt,
    })
    .from(schema.thumbnailJobs)
    .orderBy(desc(schema.thumbnailJobs.createdAt))
    .limit(limit);
}

/** The job's pictures, numbered 1, 2, 3… oldest first (the numbers stay the same when more are made). */
export async function jobImages(id: string): Promise<(NumberedImage & { notes: string[]; prompt: string })[]> {
  const rows = await db.select().from(schema.thumbnailImages).where(eq(schema.thumbnailImages.jobId, id)).orderBy(asc(schema.thumbnailImages.createdAt));
  return rows.map((r, i) => ({
    id: r.id,
    kind: "thumbnail" as const,
    number: i + 1,
    chosen: r.chosen,
    score: typeof r.review?.score === "number" ? r.review.score : null,
    notes: r.review?.notes ?? [],
    concept: (r.prompt ?? "").split("\n")[0]!.slice(0, 200),
    prompt: r.prompt ?? "",
    data: r.data,
  }));
}

export async function createJob(p: { url: string; notes?: string | null }) {
  await ensureSchemaPatches();
  const youtubeId = youtubeIdFrom(p.url);
  if (!youtubeId) throw new Error("That doesn't look like a YouTube link.");
  const [row] = await db
    .insert(schema.thumbnailJobs)
    .values({ youtubeId, notes: p.notes?.trim() || null, log: [entry("start", `Started from https://youtu.be/${youtubeId}`)] })
    .returning();
  kickJob(row!.id);
  return row!;
}

/** Make new pictures for a job, with Kalyan's feedback. */
export async function redoJob(id: string, feedback: string) {
  const row = await getJob(id);
  if (!row) throw new Error("No such thumbnail job.");
  if (WORKING.includes(row.status)) throw new Error("It's still working on this one.");
  await save(id, { status: row.analysis ? "drawing" : "queued", feedback: feedback.trim() || "Make them better.", attempts: 0, error: null }, entry("redo", `New pictures asked for: ${feedback.trim() || "make them better"}`));
  kickJob(id);
}

export async function deleteJob(id: string) {
  await db.delete(schema.thumbnailJobs).where(eq(schema.thumbnailJobs.id, id));
  await rm(jobDir(id), { recursive: true, force: true }).catch(() => undefined);
}

/** Puts one picture on the YouTube video (only when Kalyan presses it). Works for videos on his channel. */
export async function applyToYouTube(id: string, pick: { imageId?: string; number?: number }) {
  const row = await getJob(id);
  if (!row) throw new Error("No such thumbnail job.");
  const imgs = await jobImages(id);
  const img = pick.imageId ? imgs.find((i) => i.id === pick.imageId) : imgs.find((i) => i.number === pick.number);
  if (!img) throw new Error(pick.number ? `There's no thumbnail ${pick.number}. There are ${imgs.length}.` : "No such picture.");
  const dir = jobDir(id);
  await mkdir(dir, { recursive: true });
  const jpeg = await toJpeg(img.data, 1280, 720, dir);
  try {
    await setYouTubeThumbnail(row.youtubeId, jpeg);
  } catch (error) {
    const msg = (error as Error).message;
    if (/\b403\b|forbidden|permission/i.test(msg)) throw new Error("YouTube said no: you can only change thumbnails on videos from your own channel. Download it instead.");
    throw error;
  }
  await db.update(schema.thumbnailImages).set({ chosen: false }).where(eq(schema.thumbnailImages.jobId, id));
  await db.update(schema.thumbnailImages).set({ chosen: true }).where(eq(schema.thumbnailImages.id, img.id));
  await save(id, { appliedImageId: img.id, appliedAt: new Date() }, entry("youtube", `Thumbnail ${img.number} is now on the YouTube video`));
  return { number: img.number, url: `https://youtu.be/${row.youtubeId}` };
}

// ------------------------------------------------------------------ reading the video

const YT = "https://www.googleapis.com/youtube/v3";

async function ytGet(pathAndQuery: string): Promise<Response> {
  let token: string | null = null;
  try {
    token = await ytToken();
  } catch {
    token = null;
  }
  const key = process.env.YOUTUBE_API_KEY;
  if (!token && !key) throw new Error("YouTube isn't connected (Comment Bot → Setup) and YOUTUBE_API_KEY isn't set");
  const url = `${YT}${pathAndQuery}${token ? "" : `&key=${key}`}`;
  return fetch(url, { headers: token ? { authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(30_000) });
}

function isoSeconds(iso: string): number {
  const m = iso.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0);
}

function vttSeconds(t: string): number {
  const p = t.split(":").map(Number);
  return p.length === 3 ? p[0]! * 3600 + p[1]! * 60 + p[2]! : p[0]! * 60 + p[1]!;
}

/** WebVTT → timed transcript (the auto-captions repeat lines; those are dropped). */
export function parseVtt(vtt: string): PackageTranscript | null {
  const segments: PackageTranscript["segments"] = [];
  let last = "";
  for (const block of vtt.replace(/\r/g, "").split(/\n\n+/)) {
    const m = block.match(/(\d[\d:.]*)\s*-->\s*(\d[\d:.]*)[^\n]*\n([\s\S]+)/);
    if (!m) continue;
    const text = m[3]!
      .replace(/<[^>]+>/g, "")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && l !== last)
      .join(" ")
      .trim();
    if (!text) continue;
    last = m[3]!.replace(/<[^>]+>/g, "").trim().split("\n").pop()!.trim();
    segments.push({ start: vttSeconds(m[1]!), end: vttSeconds(m[2]!), text });
  }
  if (!segments.length) return null;
  return { language: null, text: segments.map((s) => s.text).join(" "), segments };
}

/** The captions, only possible for videos on Kalyan's own channel. */
async function readCaptions(videoId: string): Promise<PackageTranscript | null> {
  const list = await ytGet(`/captions?part=snippet&videoId=${videoId}`).catch(() => null);
  if (!list?.ok) return null;
  const items = ((await list.json()) as { items?: { id: string; snippet: { language: string; trackKind: string } }[] }).items ?? [];
  const pick = items.find((i) => i.snippet.trackKind !== "asr" && i.snippet.language.startsWith("en")) ?? items.find((i) => i.snippet.language.startsWith("en")) ?? items[0];
  if (!pick) return null;
  const res = await ytGet(`/captions/${pick.id}?tfmt=vtt`).catch(() => null);
  if (!res?.ok) return null;
  const t = parseVtt(await res.text());
  if (t) t.language = pick.snippet.language;
  return t;
}

/** Real frames of the video from YouTube's own frame grabs (about 25%, 50% and 75% in), with the black bars cut. */
async function readFrames(videoId: string, durationSec: number) {
  const out: { at: number; dataUrl: string }[] = [];
  for (const [i, name] of ["hq1", "hq2", "hq3"].entries()) {
    const res = await fetch(`https://i.ytimg.com/vi/${videoId}/${name}.jpg`, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (!res?.ok) continue;
    const buf = Buffer.from(await res.arrayBuffer());
    const trimmed = await sharp(buf)
      .trim({ threshold: 18 })
      .jpeg({ quality: 90 })
      .toBuffer()
      .catch(() => buf);
    out.push({ at: Math.round(durationSec * (i + 1) * 0.25), dataUrl: `data:image/jpeg;base64,${trimmed.toString("base64")}` });
  }
  return out;
}

async function stepRead(row: ThumbnailJob) {
  const res = await ytGet(`/videos?part=snippet,contentDetails&id=${row.youtubeId}`);
  if (!res.ok) throw new Error(`YouTube video details failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const item = ((await res.json()) as { items?: { snippet: { title: string; description: string; channelTitle: string; publishedAt: string; thumbnails?: Record<string, { url: string }> }; contentDetails: { duration: string } }[] }).items?.[0];
  if (!item) throw new Error("YouTube couldn't find that video (is it private or deleted?) — it doesn't look like a public video");
  const durationSec = isoSeconds(item.contentDetails.duration);
  const transcript = await readCaptions(row.youtubeId);
  const thumbs = item.snippet.thumbnails ?? {};
  const video: ThumbnailJobVideo = {
    channel: item.snippet.channelTitle,
    publishedAt: item.snippet.publishedAt ?? null,
    durationSec,
    isShort: durationSec > 0 && durationSec <= 180,
    transcriptFrom: transcript ? "captions" : "none",
    currentThumb: (thumbs.maxres ?? thumbs.high ?? thumbs.medium ?? thumbs.default)?.url ?? null,
  };
  await save(
    row.id,
    { title: item.snippet.title.slice(0, 300), description: item.snippet.description, video, transcript, status: "thinking" },
    entry(
      "read",
      `Read “${item.snippet.title}” (${item.snippet.channelTitle}, ${Math.floor(durationSec / 60)}:${String(durationSec % 60).padStart(2, "0")}). ${
        transcript ? "Got the captions." : "No captions I can read (only your own videos), so I'm working from the title, description and your notes."
      }`,
    ),
  );
}

function meta(row: ThumbnailJob) {
  return {
    fileName: row.title || row.youtubeId,
    durationSec: row.video?.durationSec ?? 0,
    format: (row.video?.isShort ? "short" : "long") as "short" | "long",
    platforms: ["youtube"],
    notes: row.notes,
  };
}

function textOnlyTranscript(row: ThumbnailJob): PackageTranscript {
  return {
    language: null,
    text: [`(No captions: use the title, description and notes.)`, `Title: ${row.title}`, `Description: ${row.description ?? ""}`, row.notes ? `Kalyan's notes: ${row.notes}` : ""].filter(Boolean).join("\n"),
    segments: [],
  };
}

async function stepThink(row: ThumbnailJob) {
  const frames = await readFrames(row.youtubeId, row.video?.durationSec ?? 0);
  const transcript = row.transcript ?? textOnlyTranscript(row);
  const { analysis, label } = await analyseVideo(db, { meta: meta(row), transcript, frames });
  await save(row.id, { analysis, status: "drawing" }, entry("thinking", `Understood the video (${label}): ${analysis.summary.slice(0, 220)}`));
}

async function makeSet(row: ThumbnailJob, feedback?: string): Promise<ImagesResult> {
  const frames = await readFrames(row.youtubeId, row.video?.durationSec ?? 0);
  const dir = jobDir(row.id);
  await mkdir(dir, { recursive: true });
  const nearest = (at: number) => frames.slice().sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at))[0]?.dataUrl ?? null;
  return makeImageSet(
    {
      dir,
      meta: meta(row),
      analysis: row.analysis!,
      title: row.title,
      description: row.description ?? "",
      coverText: "",
      transcript: row.transcript ?? null,
      frames,
      frameAt: async (at) => nearest(at),
      log: (step, message, ok) => save(row.id, {}, entry(step, message, ok)),
      save: async (img) => {
        const [saved] = await db.insert(schema.thumbnailImages).values({ jobId: row.id, kind: img.kind, data: img.data, prompt: img.prompt }).returning({ id: schema.thumbnailImages.id });
        return saved!.id;
      },
      setReview: async (id, review) => {
        await db.update(schema.thumbnailImages).set({ review }).where(eq(schema.thumbnailImages.id, id));
      },
      choose: async (_kind, id) => {
        await db.update(schema.thumbnailImages).set({ chosen: false }).where(eq(schema.thumbnailImages.jobId, row.id));
        await db.update(schema.thumbnailImages).set({ chosen: true }).where(eq(schema.thumbnailImages.id, id));
      },
    },
    [row.notes ? `Kalyan's notes: ${row.notes}` : "", feedback ? `Kalyan's feedback: ${feedback}` : ""].filter(Boolean).join("\n") || undefined,
  );
}

async function stepDraw(row: ThumbnailJob) {
  const before = (await jobImages(row.id)).length;
  let result = await makeSet(row, row.feedback ?? undefined);
  const score = (r: ImagesResult) => r.scores.thumbnail ?? null;
  const first = score(result);
  if (result.made && !result.scoreError && first != null && first < PASS_SCORE) {
    await save(row.id, {}, entry("drawing", `Best picture scored ${first}, under ${PASS_SCORE}: making one more set`, false));
    const again = await makeSet(row, [row.feedback ?? "", `The last set scored under ${PASS_SCORE}. Fix these problems:`, ...result.notes.slice(0, 12)].filter(Boolean).join("\n"));
    if (again.made && (score(again) ?? 0) < first) {
      // The first set did better: mark its best again.
      const imgs = await jobImages(row.id);
      const best = imgs.filter((i) => i.score === first).pop();
      if (best) {
        await db.update(schema.thumbnailImages).set({ chosen: false }).where(eq(schema.thumbnailImages.jobId, row.id));
        await db.update(schema.thumbnailImages).set({ chosen: true }).where(eq(schema.thumbnailImages.id, best.id));
      }
    } else if (again.made) result = { ...again, failed: [...result.failed, ...again.failed] };
  }
  const all = await jobImages(row.id);
  const fresh = all.slice(before);
  if (!fresh.length) throw new Error(`No pictures made: ${result.failed[0] ?? "unknown error"}`);
  const best = all.find((i) => i.chosen);
  await save(
    row.id,
    { status: "ready", feedback: null },
    entry("drawing", `Made ${fresh.length} thumbnails${result.scoreError ? " (couldn't score them)" : `. Best: thumbnail ${best?.number ?? "?"} at ${best?.score ?? "?"}/100`}${result.failed.length ? `. Note: ${result.failed[0]}` : ""}`),
  );
  await sendAlbum({
    images: fresh,
    link: siteLink(row.id),
    summary: `🎨 Thumbnail Studio: ${fresh.length} thumbnails for “${row.title}”`,
    text: `🎨 Thumbnails for “${row.title}”.
Tell me which one you like (e.g. “put thumbnail ${best?.number ?? 1} on YouTube”) or what to change, and I'll make new ones. You can also download them on the page.`,
  }).catch(() => false);
}

const STEPS: Record<string, (row: ThumbnailJob) => Promise<void>> = { queued: stepRead, thinking: stepThink, drawing: stepDraw };

const running = new Set<string>();

/** Run the job's steps until it's ready or a step fails. */
export async function advanceJob(id: string): Promise<void> {
  if (running.has(id)) return;
  running.add(id);
  try {
    for (let guard = 0; guard < 6; guard++) {
      const row = await getJob(id);
      if (!row) return;
      const step = STEPS[row.status];
      if (!step) return;
      try {
        await step(row);
        await save(id, { attempts: 0, error: null });
      } catch (error) {
        const msg = (error as Error).message;
        const attempts = row.attempts + 1;
        const stop = attempts >= MAX_ATTEMPTS || /isn't set|isn't connected|doesn't look like|couldn't find/i.test(msg);
        await save(
          id,
          stop ? { status: "failed", error: `${JOB_STATUS[row.status] ?? row.status}: ${msg}`, attempts } : { attempts, error: msg },
          entry(row.status, stop ? `Stopped: ${msg}` : `Failed (try ${attempts} of ${MAX_ATTEMPTS}), trying again soon: ${msg}`, false),
        );
        if (stop) await announceGate(db, { title: `⚠️ Thumbnail Studio stopped: “${row.title || row.youtubeId}”. ${msg.slice(0, 200)}`, path: siteLink(id) }).catch(() => undefined);
        return;
      }
    }
  } finally {
    running.delete(id);
  }
}

export function kickJob(id: string): void {
  void advanceJob(id).catch((e) => console.error("[thumbnail-studio]", e));
}

/** Called every minute: carry on jobs that are mid-way (a failed try waits 2 minutes). */
export async function runDueThumbnailJobs(): Promise<{ started: number }> {
  await ensureSchemaPatches();
  const due = await db
    .select({ id: schema.thumbnailJobs.id })
    .from(schema.thumbnailJobs)
    .where(and(inArray(schema.thumbnailJobs.status, WORKING), or(eq(schema.thumbnailJobs.attempts, 0), lt(schema.thumbnailJobs.updatedAt, new Date(Date.now() - 2 * 60_000)))))
    .orderBy(asc(schema.thumbnailJobs.updatedAt))
    .limit(2);
  for (const j of due) kickJob(j.id);
  return { started: due.length };
}
