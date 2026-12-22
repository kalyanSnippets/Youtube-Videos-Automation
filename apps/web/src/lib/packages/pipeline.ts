import { createHmac, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { mkdir, rm } from "node:fs/promises";
import { and, asc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import type { PackageContent, PackageLogEntry, PackagePart, PackageReview } from "@yaos/database";
import {
  analyseVideo,
  announceGate,
  checkScene,
  importListing,
  makeBackground,
  makeScene,
  planImages,
  reviewImages,
  reviewPart,
  writeListing,
  writeResources,
  PASS_SCORE,
  type PackageMeta,
} from "@yaos/agents";
import { indiaTime } from "@/lib/utils";
import { downloadDrive, extractAudio, fileSize, frameAt, packageDir, probeVideo, removePackageFiles, safeExt, sampleFrames, shrinkImage, toJpeg, transcribe } from "./media";
import { instagramConnected, publishInstagramReel, setYouTubeThumbnail, updateYouTubeVideo, uploadYouTubeDraft, youtubeConnected } from "./platforms";
import { applyPlannedPosts } from "@/lib/upload-packages";
import { loadFaces } from "./faces";
import { composeArt } from "./thumbnail-art";
import { sendPicturesForOk } from "./telegram-pictures";
import { gradientBackground, preview, styleBoard, topThumbnails } from "./thumbnail-refs";
import { findLogo, icon3D, type Logo } from "./logos";
import { planResourceLinks, resourceUrl, siteUrl, syncSiteResources, withSlugs } from "./site-resources";

/**
 * Upload Packages, step by step. Each step saves its result and moves `status` on, so the work can
 * stop anywhere (a deploy, a restart) and carry on: the minute tick (/api/comment-bot/run) picks up
 * any package that's mid-way and not locked.
 *
 *   queued → transcribing → analysing → writing → reviewing → thumbnails → ready
 *   (Kalyan approves) → publishing (upload + go live) → published
 * Every part must score PASS_SCORE (90) or more; lower parts are rewritten up to REDO_ROUNDS times.
 */

export type PackageRow = typeof schema.videoPackages.$inferSelect;

/** Statuses the worker moves on by itself. */
export const WORKING = ["downloading", "queued", "transcribing", "analysing", "writing", "reviewing", "thumbnails", "drafting", "publishing"] as const;

export const STATUS_LABEL: Record<string, string> = {
  waiting_file: "Waiting for the video",
  downloading: "Getting the video from Drive",
  queued: "In line",
  transcribing: "Transcribing (ElevenLabs)",
  analysing: "Hermes is watching the video",
  writing: "Writing titles, description, captions and resources",
  reviewing: "Scoring every part (90+ needed)",
  thumbnails: "Making thumbnails and covers",
  drafting: "Getting ready",
  ready: "Ready for your OK",
  publishing: "Publishing",
  published: "Published",
  failed: "Stopped: needs a look",
};

const LOCK_MS = 25 * 60_000;
const MAX_ATTEMPTS = 3;

function entry(step: string, message: string, ok = true): PackageLogEntry {
  return { at: new Date().toISOString(), step, message: message.slice(0, 500), ok };
}

async function load(id: string): Promise<PackageRow | null> {
  const [row] = await db.select().from(schema.videoPackages).where(eq(schema.videoPackages.id, id));
  return row ?? null;
}

async function save(id: string, patch: Partial<typeof schema.videoPackages.$inferInsert>, log?: PackageLogEntry): Promise<void> {
  await db
    .update(schema.videoPackages)
    .set({
      ...patch,
      updatedAt: new Date(),
      ...(log ? { log: sql`(${schema.videoPackages.log} || ${JSON.stringify([log])}::jsonb)` } : {}),
    })
    .where(eq(schema.videoPackages.id, id));
}

export async function addLog(id: string, step: string, message: string, ok = true) {
  await save(id, {}, entry(step, message, ok));
}

function meta(row: PackageRow): PackageMeta {
  return {
    fileName: row.fileName ?? row.title,
    durationSec: row.durationSec ?? 0,
    format: row.format === "short" ? "short" : "long",
    platforms: row.platforms,
    notes: row.notes,
  };
}

export function videoPath(row: Pick<PackageRow, "id" | "fileName">): string {
  return path.join(packageDir(row.id), `video${safeExt(row.fileName ?? "video.mp4")}`);
}

async function frames(id: string) {
  return db
    .select({ at: schema.packageImages.at, dataUrl: schema.packageImages.data })
    .from(schema.packageImages)
    .where(and(eq(schema.packageImages.packageId, id), eq(schema.packageImages.kind, "frame")))
    .orderBy(asc(schema.packageImages.at))
    .then((r) => r.map((f) => ({ at: f.at ?? 0, dataUrl: f.dataUrl })));
}

/** How many times a part is rewritten to reach 90+ before Kalyan is asked to look. */
const REDO_ROUNDS = 2;

function review(r: { pass: boolean; score: number; problems: string[] }, fixed: boolean): PackageReview {
  return { verdict: r.pass ? (fixed ? "fixed" : "pass") : "needs_you", score: r.score, notes: r.problems, at: new Date().toISOString() };
}

// ------------------------------------------------------------------ steps

async function stepDownload(row: PackageRow) {
  if (!row.sourceUrl) throw new Error("No Drive link was given.");
  const dest = videoPath({ id: row.id, fileName: row.fileName ?? "video.mp4" });
  const got = await downloadDrive(row.sourceUrl, dest, async (bytes, total) => {
    await save(row.id, { receivedBytes: bytes, sizeBytes: total ?? undefined, lockedUntil: new Date(Date.now() + LOCK_MS) });
  });
  const name = got.fileName ?? row.fileName ?? "drive-video.mp4";
  // Keep the file where videoPath() expects it, given the real extension.
  const final = videoPath({ id: row.id, fileName: name });
  if (final !== dest) await import("node:fs/promises").then((fs) => fs.rename(dest, final));
  await save(
    row.id,
    { fileName: name, title: row.title === "Drive video" ? name.replace(/\.[^.]+$/, "") : row.title, filePath: final, sizeBytes: got.size, receivedBytes: got.size, status: "queued" },
    entry("download", `Got the video from Drive (${Math.round(got.size / 1e6)} MB)`),
  );
}

async function stepProbe(row: PackageRow) {
  const file = row.filePath ?? videoPath(row);
  const p = await probeVideo(file);
  const platforms = row.platforms.length ? row.platforms : p.format === "short" ? ["youtube", "instagram"] : ["youtube"];
  await save(
    row.id,
    { durationSec: p.durationSec, width: p.width, height: p.height, format: p.format, platforms, status: "transcribing" },
    entry("check", `${p.format === "short" ? "Short / Reel" : "Long video"}, ${Math.round(p.durationSec)} s, ${p.width}×${p.height}`),
  );
}

async function stepTranscribe(row: PackageRow) {
  const file = row.filePath ?? videoPath(row);
  const dir = packageDir(row.id);
  await mkdir(dir, { recursive: true });
  const audio = path.join(dir, "audio.mp3");
  await extractAudio(file, audio);
  const transcript = await transcribe(audio);
  await rm(audio, { force: true });
  // Frames for Hermes to look at (and to base thumbnails on).
  await db.delete(schema.packageImages).where(and(eq(schema.packageImages.packageId, row.id), eq(schema.packageImages.kind, "frame")));
  const shots = await sampleFrames(file, row.durationSec ?? 60, row.format === "short" ? 6 : 10);
  if (shots.length) await db.insert(schema.packageImages).values(shots.map((f) => ({ packageId: row.id, kind: "frame", data: f.dataUrl, at: f.at })));
  const words = transcript.text.split(/\s+/).length;
  await save(row.id, { transcript, status: "analysing" }, entry("transcript", `Transcribed ${words} words (${transcript.language ?? "language auto"}), took ${shots.length} frames`));
}

async function stepAnalyse(row: PackageRow) {
  const transcript = row.transcript!;
  const f = await frames(row.id);
  let { analysis, label } = await analyseVideo(db, { meta: meta(row), transcript, frames: f });
  let r = await reviewPart(db, { part: "analysis", data: analysis, transcript });
  let fixed = false;
  for (let round = 0; !r.pass && round < REDO_ROUNDS; round++) {
    const again = await analyseVideo(db, { meta: { ...meta(row), notes: `${row.notes ?? ""}\nReviewer's notes on your last try (score ${r.score}, needs ${PASS_SCORE}+): ${r.problems.join("; ")}` }, transcript, frames: f });
    analysis = again.analysis;
    label = again.label;
    r = await reviewPart(db, { part: "analysis", data: analysis, transcript });
    fixed = true;
  }
  const promises = analysis.promises.map((p) => p.keyword).join(", ");
  await save(
    row.id,
    { analysis, reviews: { ...row.reviews, analysis: review(r, fixed) }, status: "writing" },
    entry("analysis", `Understood the video (${label}). Promises found: ${promises || "none"}. Review ${r.score}/100`),
  );
}

/** The video's page in the public Video library (packages made from the Drive folder). */
async function libraryUrl(row: Pick<PackageRow, "driveVideoId">): Promise<string | null> {
  if (!row.driveVideoId) return null;
  const [v] = await db.select({ slug: schema.driveVideos.slug }).from(schema.driveVideos).where(eq(schema.driveVideos.id, row.driveVideoId));
  return v ? `${siteUrl().replace(/\/$/, "")}/library/${v.slug}` : null;
}

/** Packages from the Drive folder link their keyword to the video's library page (its setup guide). */
async function docLinks(row: PackageRow, analysis: NonNullable<PackageRow["analysis"]>) {
  const url = await libraryUrl(row);
  return url ? analysis.promises.map((p) => ({ keyword: p.keyword, url })) : [];
}

/** Kalyan's own upload package doc: use his words; the review step rewrites only parts under 90. */
async function stepImportDoc(row: PackageRow) {
  const analysis = row.analysis!;
  const { listing, keywords, label } = await importListing(db, { doc: row.sourceDoc!, libraryUrl: await libraryUrl(row), format: row.format });
  // The doc's comment keyword counts as a promise, even if the transcript didn't catch it.
  const have = new Set(analysis.promises.map((p) => p.keyword));
  const promises = [...analysis.promises, ...keywords.filter((k) => !have.has(k)).map((keyword) => ({ keyword, promised: "the setup guide (from your upload package doc)", at: 0 }))];
  const content: PackageContent = { ...listing, resources: [] };
  await save(
    row.id,
    { content, analysis: { ...analysis, promises }, title: listing.youtube.title, status: "reviewing" },
    entry("writing", `Read your upload package doc (${label}). Title: “${listing.youtube.title}”. Keyword${keywords.length === 1 ? "" : "s"}: ${keywords.join(", ") || "none found"}`),
  );
}

async function stepWrite(row: PackageRow) {
  if (row.sourceDoc) return stepImportDoc(row);
  const transcript = row.transcript!;
  const analysis = row.analysis!;
  // Each resource's page on aiwithkalyan.com is decided first, so the description can link to it.
  const links = await planResourceLinks(row.id, analysis, row.content);
  const [{ listing, label }, res] = await Promise.all([
    writeListing(db, { meta: meta(row), transcript, analysis, links, siteUrl: siteUrl() }),
    writeResources(db, { meta: meta(row), transcript, analysis }),
  ]);
  const content: PackageContent = withSlugs({ ...listing, resources: res.resources }, links);
  await syncSiteResources(row.id, content);
  await save(
    row.id,
    { content, title: listing.youtube.title, status: "reviewing" },
    entry("writing", `Wrote the listing (${label}) and ${res.resources.length} resource${res.resources.length === 1 ? "" : "s"} (${res.label})`),
  );
}

async function stepReview(row: PackageRow) {
  const transcript = row.transcript!;
  const analysis = row.analysis!;
  let content = row.content!;
  const reviews = { ...row.reviews };
  const notes: string[] = [];

  const listingParts = ["youtube", "instagram"] as const;
  // Rewrite only the failing parts' problems, up to REDO_ROUNDS times, until both score 90+.
  let results = await Promise.all(listingParts.map((part) => reviewPart(db, { part, data: content[part], transcript, analysis })));
  const firstPass = results.map((r) => r.pass);
  for (let round = 0; results.some((r) => !r.pass) && round < REDO_ROUNDS; round++) {
    const feedback = listingParts.flatMap((part, i) => (results[i]!.pass ? [] : results[i]!.problems.map((p) => `${part} (scored ${results[i]!.score}, needs ${PASS_SCORE}+): ${p}`))).join("\n");
    const links = row.sourceDoc ? await docLinks(row, analysis) : await planResourceLinks(row.id, analysis, content);
    const { listing } = await writeListing(db, { meta: meta(row), transcript, analysis, links, siteUrl: siteUrl(), feedback, current: { youtube: content.youtube, instagram: content.instagram, checks: content.checks } });
    content = { ...content, ...listing };
    results = await Promise.all(listingParts.map((part, i) => (results[i]!.pass ? results[i]! : reviewPart(db, { part, data: content[part], transcript, analysis }))));
  }
  for (const [i, part] of listingParts.entries()) {
    reviews[part] = review(results[i]!, !firstPass[i]);
    notes.push(`${part} ${results[i]!.score}`);
  }

  if (content.resources.length) {
    let r = await reviewPart(db, { part: "resources", data: content.resources, transcript, analysis });
    let fixed = false;
    for (let round = 0; !r.pass && round < REDO_ROUNDS; round++) {
      const { resources } = await writeResources(db, { meta: meta(row), transcript, analysis, feedback: `Scored ${r.score}, needs ${PASS_SCORE}+:\n${r.problems.join("\n")}`, current: content.resources });
      content = { ...content, resources: withSlugs({ ...content, resources }, await planResourceLinks(row.id, analysis, content)).resources };
      r = await reviewPart(db, { part: "resources", data: content.resources, transcript, analysis });
      fixed = true;
    }
    reviews.resources = review(r, fixed);
    notes.push(`resources ${r.score}`);
  }
  await syncSiteResources(row.id, content);
  const low = Object.entries(reviews).filter(([, v]) => v && v.score < PASS_SCORE).map(([k]) => k);
  await save(
    row.id,
    { content, reviews, title: content.youtube.title, status: "thumbnails" },
    entry("review", `Scores: ${notes.join(", ")}${low.length ? `. Still under ${PASS_SCORE}: ${low.join(", ")} (check these before you approve)` : ` (all ${PASS_SCORE}+)`}`, low.length === 0),
  );
}

export interface ImagesResult {
  made: number;
  failed: string[];
  faces: number;
  /** The chosen picture's score per kind (null when it couldn't be scored). */
  scores: Record<string, number | null>;
  /** Why the pictures couldn't be scored, if they couldn't. */
  scoreError: string | null;
  /** The scorer's notes on the weak pictures, for the next round. */
  notes: string[];
}

export async function makeImages(row: PackageRow, feedback?: string): Promise<ImagesResult> {
  const content = row.content!;
  const analysis = row.analysis!;
  const file = row.filePath ?? videoPath(row);
  const f = await frames(row.id);
  const faces = await loadFaces();
  // 1. Study what the top videos on this topic put on their thumbnails.
  const top = await topThumbnails([analysis.topic, content.youtube.title]).catch((e) => ({ refs: [], note: (e as Error).message }));
  // 2. Plan: hook text, which face photo, layout, background.
  const { study, video, tools, ideas } = await planImages(db, {
    meta: meta(row),
    analysis,
    title: content.youtube.title,
    coverText: content.instagram.coverText,
    frames: f,
    faces: await Promise.all(faces.map((x) => preview(x.cutout ?? x.photo))),
    refs: top.refs,
    styleBoard: await styleBoard().catch(() => []),
    feedback,
    description: content.youtube.description,
    transcript: row.transcript,
  });
  // A real proof card needs room beside the words: those thumbnails use a side layout.
  for (const idea of ideas) {
    if (idea.proofAt == null) continue;
    if (idea.layout === "face-center") idea.layout = "face-right";
    if (idea.textArea === "top") idea.textArea = idea.layout === "face-left" ? "right" : "left";
  }
  // The tools' REAL logos (open brand-icon library, else their website icon), as glossy 3D app icons.
  const logos = new Map<string, Logo>();
  for (const t of tools) {
    const l = await findLogo(t).catch(() => null);
    if (l) logos.set(t.name.toLowerCase(), l);
  }
  const iconCache = new Map<string, Buffer>();
  const iconFor = async (name: string, tilt = 0) => {
    const l = logos.get(name.toLowerCase());
    if (!l) return null;
    const key = `${name}:${tilt}`;
    if (!iconCache.has(key)) iconCache.set(key, await icon3D(l, 512, tilt));
    return iconCache.get(key)!;
  };
  await addLog(
    row.id,
    "thumbnails",
    `${
      top.refs.length
        ? `Studied ${top.refs.length} top thumbnails on “${analysis.topic}” (${top.refs.map((r) => r.channel).join(", ")}): ${study.join("; ")}`
        : `Couldn't study top thumbnails (${top.note ?? "none found"}), so planned from your style board.`
    }${video?.surprise ? ` The video's hook: ${video.surprise}.` : ""} Concepts: ${ideas.map((i) => `${i.kind === "cover" ? "cover " : ""}${i.concept || "?"} (${i.mechanism})`).join(", ")}. Logos: ${tools.map((t) => `${t.name} ${logos.has(t.name.toLowerCase()) ? "✓" : "(not found)"}`).join(", ") || "none"}.`,
  );
  // Real photos (not cut-outs) are the face references for the scenes and the face check.
  const facePhotos = await Promise.all(faces.slice(0, 3).map((x) => preview(x.photo, 768)));
  const failed: string[] = [];
  const made: { id: string; kind: string; dataUrl: string; concept: string; evidence: string }[] = [];
  let aiDown = false;
  for (const idea of ideas) {
    // A sharp frame from the chosen moment, bigger than the analysis frames.
    const at = idea.frameAt ?? analysis.thumbnailMoments[0]?.at ?? null;
    const frame = at != null ? await frameAt(file, at, 1280).catch(() => null) : null;
    const icons = (await Promise.all(idea.icons.map(async (n, i) => ({ name: n, buf: await iconFor(n, idea.icons.length > 1 ? (i ? 10 : -10) : 8) })))).filter(
      (x): x is { name: string; buf: Buffer } => Boolean(x.buf),
    );
    const iconRefs = icons.map((x) => ({ name: x.name, image: `data:image/png;base64,${x.buf.toString("base64")}` }));
    // REAL PROOF: the actual frame from the video, put on as a screenshot card (never redrawn by the AI).
    const proof = idea.proofAt != null ? await frameAt(file, idea.proofAt, 1280).catch(() => null) : null;
    try {
      let dataUrl: string | null = null;
      let how = "";
      // 1. The creative scene: the AI draws Kalyan doing something with the real logos. Kept only if the strict
      //    face check says it's clearly him (two tries).
      if (!aiDown && facePhotos.length) {
        for (let attempt = 0; attempt < 2 && !dataUrl; attempt++) {
          let scene: { dataUrl: string; label: string };
          try {
            scene = await makeScene(db, idea, { faces: facePhotos, icons: iconRefs, frame });
          } catch (error) {
            failed.push((error as Error).message);
            aiDown = true;
            break;
          }
          const checked = await checkScene(db, { image: scene.dataUrl, faces: facePhotos, icons: iconRefs }).catch((e) => ({ sameFace: 0, logosOk: false, problems: [`the check failed: ${(e as Error).message}`] }));
          if (checked.sameFace >= 85 && checked.logosOk) {
            dataUrl = await composeArt({ kind: idea.kind, background: scene.dataUrl, scene: true, textArea: idea.textArea, face: null, layout: idea.layout, bigWord: idea.bigWord, text: idea.text, tag: idea.tag, arrow: idea.arrow, highlight: idea.highlight, accent: idea.accent, proof });
            how = `AI scene (${scene.label}), face check ${checked.sameFace}/100`;
          } else {
            await addLog(row.id, "thumbnails", `Threw away a ${idea.kind} scene: face check ${checked.sameFace}/100${checked.logosOk ? "" : ", a logo was wrong"}${checked.problems.length ? ` (${checked.problems.slice(0, 2).join("; ")})` : ""}`, false);
          }
        }
      }
      // 2. Otherwise: your real cut-out photo, the real 3D logos and the words on an AI background (or a video frame).
      if (!dataUrl) {
        let background: string;
        let soften = false;
        let label: string;
        try {
          if (aiDown) throw new Error("skipped: the picture models failed");
          const bg = await makeBackground(db, idea, frame);
          background = bg.dataUrl;
          label = bg.label;
        } catch (error) {
          if (!aiDown) failed.push((error as Error).message);
          aiDown = true;
          background = frame ?? f[0]?.dataUrl ?? (await gradientBackground(idea.accent, idea.kind));
          soften = Boolean(frame ?? f[0]);
          label = frame ?? f[0] ? "a frame from your video" : "a plain background";
        }
        const face = idea.face != null ? faces[idea.face] : undefined;
        dataUrl = await composeArt({
          kind: idea.kind,
          background,
          softenBackground: soften,
          face: face?.cutout ?? null,
          icons: icons.map((x) => x.buf),
          bigWord: idea.bigWord,
          text: idea.text,
          tag: idea.tag,
          arrow: idea.arrow,
          highlight: idea.highlight,
          layout: idea.layout,
          accent: idea.accent,
          proof,
        });
        how = !faces.length
          ? `${label}, without your face (add face photos in Settings)`
          : face && !face.cutout
            ? `${label}, without your face (open Settings once so your photos get cut out)`
            : `your real photo on ${label}`;
      }
      const [saved] = await db
        .insert(schema.packageImages)
        .values({
          packageId: row.id,
          kind: idea.kind,
          data: dataUrl,
          prompt: [
            `${idea.concept ? `${idea.concept} (${idea.mechanism}): ` : ""}${[idea.bigWord, idea.text, idea.tag].filter(Boolean).join(" · ")}`,
            idea.curiosity ? `Curiosity: ${idea.curiosity}` : "",
            idea.evidence ? `Backed by: ${idea.evidence}` : "",
            proof ? `Real proof: the frame at ${Math.round(idea.proofAt!)} s of your video` : "",
            "",
            idea.scene,
            idea.why ? `Idea: ${idea.why}` : "",
            `Made as: ${how}`,
          ]
            .filter((l, i) => l || i === 4)
            .join("\n"),
        })
        .returning({ id: schema.packageImages.id });
      made.push({ id: saved!.id, kind: idea.kind, dataUrl, concept: idea.concept, evidence: idea.evidence });
    } catch (error) {
      failed.push((error as Error).message);
    }
  }
  const scores: Record<string, number | null> = {};
  const notes: string[] = [];
  let scoreError: string | null = null;
  if (made.length) {
    // Smaller JPEG copies: quicker, and well inside the models' picture size limits.
    const small = await Promise.all(
      made.map(async (m) => ({ kind: m.kind, concept: m.concept, evidence: m.evidence, dataUrl: await shrinkImage(m.dataUrl, 768, packageDir(row.id)).catch(() => m.dataUrl) })),
    );
    const r = await reviewImages(db, { title: content.youtube.title, images: small, summary: analysis.summary }).catch((e) => {
      scoreError = (e as Error).message;
      return null;
    });
    const scored = new Map<string, number>();
    if (r) {
      for (const s of r.scores) {
        const m = made[s.index];
        if (!m) continue;
        scored.set(m.id, s.score);
        if (s.score < PASS_SCORE) notes.push(...(s.notes ?? []).map((n) => `${m.kind} (scored ${s.score}): ${n}`));
        const rubric = s.rubric
          ? `Story ${s.rubric.story ?? "?"}/25 · Curiosity ${s.rubric.curiosity ?? "?"}/25 · Truth ${s.rubric.truth ?? "?"}/20 · Phone ${s.rubric.mobile ?? "?"}/15 · Design ${s.rubric.design ?? "?"}/15`
          : null;
        await db
          .update(schema.packageImages)
          .set({ review: { score: s.score, notes: [...(rubric ? [rubric] : []), ...(s.notes ?? [])] } })
          .where(eq(schema.packageImages.id, m.id));
      }
      if (r.why) await addLog(row.id, "thumbnails", `Best thumbnail: ${r.why}`);
    }
    const kinds = row.platforms.includes("instagram") ? (["thumbnail", "cover"] as const) : (["thumbnail"] as const);
    for (const kind of kinds) {
      // The highest-scoring picture of this kind (or the first one when nothing was scored).
      const chosen = made.filter((m) => m.kind === kind).sort((a, b) => (scored.get(b.id) ?? -1) - (scored.get(a.id) ?? -1))[0] ?? null;
      scores[kind] = chosen ? (scored.get(chosen.id) ?? null) : null;
      if (!chosen) continue;
      await db
        .update(schema.packageImages)
        .set({ chosen: false })
        .where(and(eq(schema.packageImages.packageId, row.id), eq(schema.packageImages.kind, kind)));
      await db.update(schema.packageImages).set({ chosen: true }).where(eq(schema.packageImages.id, chosen.id));
    }
  }
  return { made: made.length, failed, faces: faces.length, scores, scoreError, notes };
}

async function stepThumbnails(row: PackageRow) {
  let result = await makeImages(row);
  const low = (r: ImagesResult) => Object.values(r.scores).some((v) => v != null && v < PASS_SCORE);
  // One more set when the best picture scored under 90 (the scorer's notes go into the new plan).
  if (result.made && !result.scoreError && low(result)) {
    await addLog(row.id, "thumbnails", `Best pictures scored ${Object.entries(result.scores).map(([k, v]) => `${k} ${v ?? "?"}`).join(", ")}, under ${PASS_SCORE}: making one more set`, false);
    const again = await makeImages(row, [`The last set scored under ${PASS_SCORE}. Fix these problems:`, ...result.notes.slice(0, 12)].join("\n"));
    // Keep whichever set did better (makeImages already marked its own best as chosen).
    const total = (r: ImagesResult) => Object.values(r.scores).reduce<number>((a, v) => a + (v ?? 0), 0);
    if (again.made && total(again) < total(result)) await chooseBest(row, result);
    else if (again.made) result = { ...again, failed: [...result.failed, ...again.failed] };
  }
  const { made, failed, faces, scores, scoreError } = result;
  const values = Object.values(scores).filter((v): v is number => typeof v === "number");
  const score = values.length ? Math.min(...values) : 0;
  const passed = made > 0 && !scoreError && values.length > 0 && score >= PASS_SCORE;
  const reviews = { ...row.reviews };
  reviews.thumbnails = {
    verdict: passed ? "pass" : "needs_you",
    score,
    notes: [
      ...(scoreError ? [`Couldn't score the pictures: ${scoreError.slice(0, 200)}`] : []),
      ...(made && !scoreError && score < PASS_SCORE ? [`Best picture scored ${score}, under ${PASS_SCORE}. Pick another, upload your own, or redo with feedback.`] : []),
      ...(failed.length ? [made ? `The picture models had a problem, so a frame from your video was used as the background: ${failed[0]}` : `No pictures: ${failed[0]}`] : []),
    ],
    at: new Date().toISOString(),
  };
  await save(
    row.id,
    { reviews, status: "ready" },
    entry(
      "thumbnails",
      made
        ? `Made ${made} pictures${faces ? "" : " (no face photos yet: add some in Settings)"}. ${scoreError ? "Couldn't score them" : `Scores: ${Object.entries(scores).map(([k, v]) => `${k} ${v ?? "?"}`).join(", ")}`}${failed.length ? `. Note: ${failed[0]}` : ""}`
        : `No pictures made: ${failed[0] ?? "unknown error"}. You can upload your own or try again.`,
      passed,
    ),
  );
  await notifyReady(row);
}

/** Mark the chosen pictures of an earlier set again (when the second set did worse). */
async function chooseBest(row: PackageRow, r: ImagesResult) {
  const imgs = await db.select().from(schema.packageImages).where(eq(schema.packageImages.packageId, row.id));
  for (const [kind, score] of Object.entries(r.scores)) {
    if (score == null) continue;
    const pick = imgs.find((i) => i.kind === kind && i.review?.score === score);
    if (!pick) continue;
    await db.update(schema.packageImages).set({ chosen: false }).where(and(eq(schema.packageImages.packageId, row.id), eq(schema.packageImages.kind, kind)));
    await db.update(schema.packageImages).set({ chosen: true }).where(eq(schema.packageImages.id, pick.id));
  }
}

async function chosenImage(id: string, kind: "thumbnail" | "cover") {
  const [img] = await db
    .select()
    .from(schema.packageImages)
    .where(and(eq(schema.packageImages.packageId, id), eq(schema.packageImages.kind, kind), eq(schema.packageImages.chosen, true)));
  return img ?? null;
}

function ytMeta(content: PackageContent) {
  return { title: content.youtube.title, description: content.youtube.description, tags: content.youtube.tags };
}

/** Older packages that were waiting to be drafted: nothing goes to YouTube before approval any more. */
async function stepDraft(row: PackageRow) {
  await save(row.id, { status: "ready" }, entry("ready", "Ready for your OK. Nothing is uploaded until you approve."));
  await notifyReady(row);
}

async function notifyReady(row: PackageRow) {
  const fresh = (await load(row.id)) ?? row;
  // The pictures go to Telegram first: nothing is uploaded until Kalyan OKs them.
  const sent = await sendPicturesForOk({ packageId: row.id, title: fresh.title, draft: fresh.publishMode === "draft", heading: "📦 Upload package ready. Pictures" }).catch(() => false);
  if (!sent) await announceGate(db, { title: `📦 Upload package ready for your OK: “${fresh.title}”`, path: `${process.env.SITE_URL ?? ""}/packages/${row.id}` }).catch(() => undefined);
}

// ------------------------------------------------------------------ publish (after approval)

export function signedMediaUrl(id: string, kind: "video" | "cover", ttlSec = 6 * 3600): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const sig = createHmac("sha256", process.env.APP_SECRET ?? "").update(`${id}:${kind}:${exp}`).digest("hex").slice(0, 40);
  return `${(process.env.SITE_URL ?? "").replace(/\/$/, "")}/api/package-media/${id}?kind=${kind}&exp=${exp}&sig=${sig}`;
}

export function checkMediaSignature(id: string, kind: string, exp: string, sig: string): boolean {
  if (!process.env.APP_SECRET || Number(exp) * 1000 < Date.now()) return false;
  const want = createHmac("sha256", process.env.APP_SECRET).update(`${id}:${kind}:${exp}`).digest("hex").slice(0, 40);
  return want.length === sig.length && timingSafeEqual(Buffer.from(want), Buffer.from(sig));
}

function instagramCaption(content: PackageContent): string {
  const tags = content.instagram.hashtags.filter((h) => !content.instagram.caption.includes(h)).join(" ");
  return tags ? `${content.instagram.caption}\n\n${tags}` : content.instagram.caption;
}

async function stepPublish(row: PackageRow) {
  const content = row.content!;
  const done: string[] = [];
  // "draft": YouTube gets a Private upload (a draft) and Instagram waits for "Post to Instagram".
  const draft = row.publishMode === "draft" || row.publishMode === "instagram_now";
  const instagramNow = row.publishMode !== "draft";

  // 1. YouTube: upload now if there's no draft yet, then go public (or stay private as a draft).
  if (row.platforms.includes("youtube") && row.youtubePrivacy !== "public" && !(draft && row.youtubeVideoId)) {
    let videoId = row.youtubeVideoId;
    if (!videoId) {
      if (!(await youtubeConnected())) throw new Error("YouTube isn't connected. Connect it on Comment Bot → Setup, then press Try again.");
      const file = row.filePath ?? videoPath(row);
      const size = (await fileSize(file)) || row.sizeBytes || 0;
      let last = 0;
      videoId = await uploadYouTubeDraft(file, size, ytMeta(content), async (sent) => {
        if (Date.now() - last < 10_000) return;
        last = Date.now();
        await save(row.id, { lockedUntil: new Date(Date.now() + LOCK_MS) }, entry("publish", `Uploading to YouTube: ${Math.round((sent / size) * 100)}%`));
      });
      await save(row.id, { youtubeVideoId: videoId, youtubePrivacy: "private" }, entry("publish", "Uploaded to YouTube"));
    }
    // The chosen thumbnail (Kalyan may have picked another one).
    const thumb = await chosenImage(row.id, "thumbnail");
    if (thumb) {
      await setYouTubeThumbnail(videoId, await toJpeg(thumb.data, 1280, 720, packageDir(row.id))).catch((e) =>
        addLog(row.id, "publish", `Thumbnail not set: ${(e as Error).message}`, false),
      );
    }
    const { privacy } = await updateYouTubeVideo(videoId, ytMeta(content), draft ? "private" : "public", draft ? null : row.publishAt);
    await save(row.id, { youtubePrivacy: privacy }, entry("publish", draft ? `Saved on YouTube as a Private draft, with the title, description and tags filled in: studio.youtube.com/video/${videoId}/edit` : privacy === "public" ? `Live on YouTube: youtu.be/${videoId}` : privacy === "scheduled" ? `Scheduled on YouTube for ${row.publishAt ? indiaTime(row.publishAt) : "?"}` : `YouTube kept it ${privacy}. If it says "locked as private", publish it in YouTube Studio (see the note on the page).`, draft || privacy !== "private"));
    done.push(draft ? "YouTube draft" : "YouTube");
  }

  // 2. Instagram Reel (no drafts there, so it's created now).
  if (row.platforms.includes("instagram") && !row.instagramMediaId && instagramNow) {
    if (!(await instagramConnected())) throw new Error("Instagram isn't connected. Connect it on Comment Bot → Setup, then press Publish again.");
    const cover = await chosenImage(row.id, "cover");
    const reel = await publishInstagramReel({ videoUrl: signedMediaUrl(row.id, "video"), coverUrl: cover ? signedMediaUrl(row.id, "cover") : null, caption: instagramCaption(content) });
    await save(row.id, { instagramMediaId: reel.id, instagramPermalink: reel.permalink }, entry("publish", `Live on Instagram${reel.permalink ? `: ${reel.permalink}` : ""}`));
    done.push("Instagram");
  }

  // 3. The resource: the comment bot sends it and the website shows it, once the hourly sync sees the video.
  // The resource pages on aiwithkalyan.com go public now (with the video links).
  if (content.resources.length) {
    const fresh = await load(row.id);
    await syncSiteResources(row.id, content, {
      publish: true,
      videoUrl: fresh?.youtubeVideoId ? `https://youtu.be/${fresh.youtubeVideoId}` : null,
      instagramUrl: fresh?.instagramPermalink ?? null,
    });
  }

  // Packages from the Drive folder: the guide lives on the video's library page, which goes live now too.
  if (row.driveVideoId && !content.resources.length && !row.plannedPostId) {
    const url = await libraryUrl(row);
    const keywords = (row.analysis?.promises ?? []).map((p) => p.keyword);
    await db
      .update(schema.driveVideos)
      .set({ status: "approved", approvedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(schema.driveVideos.id, row.driveVideoId), inArray(schema.driveVideos.status, ["new"])));
    if (keywords.length && url) {
      const [planned] = await db
        .insert(schema.plannedPosts)
        .values({
          label: content.youtube.title.slice(0, 300),
          youtubeTitle: content.youtube.title.slice(0, 300),
          instagramCaption: content.instagram.caption,
          keywords: keywords.join(", ").slice(0, 300),
          promptName: `${content.youtube.title.slice(0, 160)}: setup guide`,
          prompt: `Here's the video and my free setup guide, step by step with a PDF: ${url}`,
          extraLink: url.slice(0, 500),
        })
        .returning({ id: schema.plannedPosts.id });
      await save(row.id, { plannedPostId: planned!.id }, entry("publish", `Comment bot set up for ${keywords.join(", ")}: it sends ${url} once the video syncs from YouTube / Instagram. The guide page is live in your Video library.`));
      await applyPlannedPosts().catch(() => undefined);
    } else {
      await addLog(row.id, "publish", "No comment keyword found, so the comment bot wasn't set up. Add one in Videos.", false);
    }
  }

  if (content.resources.length && !row.plannedPostId) {
    const keywords = content.resources.map((r) => r.keyword);
    // The bot's DM points to the page (step-by-step + PDF) instead of pasting the whole guide.
    const prompt = content.resources
      .map((r) => (r.slug ? `Here's your free ${r.name}, step by step with a PDF: ${resourceUrl(r.slug)}` : `## ${r.name}\n\n${r.content}`))
      .join("\n\n");
    const [planned] = await db
      .insert(schema.plannedPosts)
      .values({
        label: content.youtube.title.slice(0, 300),
        youtubeTitle: content.youtube.title.slice(0, 300),
        instagramCaption: content.instagram.caption,
        keywords: keywords.join(", ").slice(0, 300),
        promptName: (content.resources.length === 1 ? content.resources[0]!.name : `Resources for ${content.youtube.title}`).slice(0, 200),
        prompt,
        extraLink: (content.resources[0]?.slug ? resourceUrl(content.resources[0].slug) : content.resources.find((r) => r.link)?.link)?.slice(0, 500) ?? null,
      })
      .returning({ id: schema.plannedPosts.id });
    await save(row.id, { plannedPostId: planned!.id }, entry("publish", `Resource saved for keyword${keywords.length > 1 ? "s" : ""} ${keywords.join(", ")}: the comment bot turns on when the video syncs`));
    await applyPlannedPosts().catch(() => undefined);
  }

  const waitingInstagram = row.platforms.includes("instagram") && !instagramNow && !row.instagramMediaId;
  await save(
    row.id,
    { status: "published", publishedAt: row.publishedAt ?? new Date(), lockedUntil: null },
    entry("publish", `Done: ${done.join(" + ") || "nothing new"}${waitingInstagram ? '. The Instagram Reel waits for you: press "Post to Instagram" when you want it live.' : ""}`),
  );
  await announceGate(db, {
    title: draft
      ? `📝 “${content.youtube.title}”: ${done.length ? done.join(" + ") : "saved"}${waitingInstagram ? ". Instagram waits for your “Post to Instagram”." : "."}`
      : `✅ Published “${content.youtube.title}”`,
    path: `${process.env.SITE_URL ?? ""}/packages/${row.id}`,
  }).catch(() => undefined);
}

// ------------------------------------------------------------------ the worker

const STEPS: Record<string, (row: PackageRow) => Promise<void>> = {
  downloading: stepDownload,
  queued: stepProbe,
  transcribing: stepTranscribe,
  analysing: stepAnalyse,
  writing: stepWrite,
  reviewing: stepReview,
  thumbnails: stepThumbnails,
  drafting: stepDraft,
  publishing: stepPublish,
};

/** Take the package's lock if nobody holds it. */
async function claim(id: string): Promise<boolean> {
  const res = await db
    .update(schema.videoPackages)
    .set({ lockedUntil: new Date(Date.now() + LOCK_MS) })
    .where(and(eq(schema.videoPackages.id, id), or(isNull(schema.videoPackages.lockedUntil), lt(schema.videoPackages.lockedUntil, new Date()))))
    .returning({ id: schema.videoPackages.id });
  return res.length > 0;
}

/** Run the package's steps until it waits for Kalyan, finishes, or a step fails. */
export async function advancePackage(id: string): Promise<void> {
  await ensureSchemaPatches();
  if (!(await claim(id))) return;
  try {
    for (let guard = 0; guard < 12; guard++) {
      const row = await load(id);
      if (!row) return;
      const step = STEPS[row.status];
      if (!step) break;
      try {
        await step(row);
        await save(id, { attempts: 0, error: null, lockedUntil: new Date(Date.now() + LOCK_MS) });
      } catch (error) {
        const msg = (error as Error).message;
        const attempts = row.attempts + 1;
        const stop = attempts >= MAX_ATTEMPTS || /isn't set|isn't installed|isn't connected|doesn't look like|didn't give the file|no video track|reconnect|isn't valid|credits left/i.test(msg);
        await save(
          id,
          stop ? { status: "failed", error: `${STATUS_LABEL[row.status] ?? row.status}: ${msg}`, attempts, lockedUntil: null } : { attempts, error: msg, lockedUntil: new Date(Date.now() + 2 * 60_000) },
          entry(row.status, stop ? `Stopped: ${msg}` : `Failed (try ${attempts} of ${MAX_ATTEMPTS}), retrying in 2 minutes: ${msg}`, false),
        );
        if (stop) {
          await announceGate(db, { title: `⚠️ Upload package stopped: “${row.title}”. ${msg.slice(0, 200)}`, path: `${process.env.SITE_URL ?? ""}/packages/${id}` }).catch(() => undefined);
        }
        return; // the tick retries after the 2-minute lock
      }
    }
  } finally {
    await db
      .update(schema.videoPackages)
      .set({ lockedUntil: null })
      .where(and(eq(schema.videoPackages.id, id), inArray(schema.videoPackages.status, ["ready", "published", "failed", "waiting_file"])));
  }
}

/** Called every minute: carry on any package that's mid-way and not locked; tidy up old video files. */
export async function runDuePackages(budgetMs = 50_000): Promise<{ started: number }> {
  await ensureSchemaPatches();
  const due = await db
    .select({ id: schema.videoPackages.id })
    .from(schema.videoPackages)
    .where(and(inArray(schema.videoPackages.status, [...WORKING]), or(isNull(schema.videoPackages.lockedUntil), lt(schema.videoPackages.lockedUntil, new Date()))))
    .orderBy(asc(schema.videoPackages.updatedAt))
    .limit(2);
  // Don't hold the tick: the steps run in the background of this server.
  for (const p of due) void advancePackage(p.id).catch((e) => console.error("[packages]", e));
  void cleanupOldFiles().catch(() => undefined);
  void budgetMs;
  return { started: due.length };
}

/** Videos are deleted from the server 7 days after publishing (YouTube and Instagram have them). */
async function cleanupOldFiles() {
  const old = await db
    .select({ id: schema.videoPackages.id })
    .from(schema.videoPackages)
    .where(
      and(
        eq(schema.videoPackages.status, "published"),
        lt(schema.videoPackages.publishedAt, new Date(Date.now() - 7 * 86_400_000)),
        sql`${schema.videoPackages.filePath} IS NOT NULL`,
        // Keep the file while the Instagram Reel still waits for "Post to Instagram".
        sql`NOT (${schema.videoPackages.publishMode} = 'draft' AND ${schema.videoPackages.instagramMediaId} IS NULL AND ${schema.videoPackages.platforms} @> '["instagram"]'::jsonb)`,
      ),
    );
  for (const p of old) {
    await removePackageFiles(p.id);
    await save(p.id, { filePath: null }, entry("cleanup", "Deleted the video file from the server (7 days after publishing)"));
  }
}

/** Start working on a package now, without making the click wait. */
export function kickPackage(id: string): void {
  void advancePackage(id).catch((e) => console.error("[packages]", e));
}

export { load as loadPackage, save as savePackage, entry as logEntry };
export type { PackagePart };
