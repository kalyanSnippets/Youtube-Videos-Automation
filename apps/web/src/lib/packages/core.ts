import { appendFile, mkdir, truncate } from "node:fs/promises";
import { and, desc, eq } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import type { PackageContent, PackageReview } from "@yaos/database";
import { reviewPart, writeListing, writeResources } from "@yaos/agents";
import { driveFileId, fileSize, packageDir, removePackageFiles } from "./media";
import { addLog, advancePackage, kickPackage, loadPackage, logEntry, makeImages, savePackage, STATUS_LABEL, videoPath, type PackageRow } from "./pipeline";
import { planResourceLinks, siteUrl, syncSiteResources } from "./site-resources";
import { numberedImages, sendPicturesForOk } from "./telegram-pictures";

/** Shared by the admin pages and Hermes's tools (lib/mcp/tools.ts). */

export const MAX_VIDEO_BYTES = 12 * 1024 ** 3; // 12 GB
export const CHUNK_BYTES = 8 * 1024 * 1024; // under Next's 10 MB request limit

export async function listPackages(limit = 50) {
  await ensureSchemaPatches();
  return db.select().from(schema.videoPackages).orderBy(desc(schema.videoPackages.createdAt)).limit(limit);
}

export async function getPackage(id: string) {
  await ensureSchemaPatches();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return loadPackage(id);
}

export async function packageImages(id: string) {
  return db
    .select({ id: schema.packageImages.id, kind: schema.packageImages.kind, chosen: schema.packageImages.chosen, review: schema.packageImages.review, prompt: schema.packageImages.prompt, at: schema.packageImages.at, createdAt: schema.packageImages.createdAt })
    .from(schema.packageImages)
    .where(eq(schema.packageImages.packageId, id))
    .orderBy(desc(schema.packageImages.createdAt));
}

function cleanPlatforms(p: string[] | undefined): string[] {
  return (p ?? []).filter((x) => x === "youtube" || x === "instagram");
}

/** Admin upload: make the package, then the browser sends the file in pieces. */
export async function createUploadPackage(p: { fileName: string; size: number; notes?: string | null; platforms?: string[] }) {
  await ensureSchemaPatches();
  if (!p.size || p.size > MAX_VIDEO_BYTES) throw new Error("The video must be under 12 GB.");
  if (!/\.(mp4|mov|m4v|webm|mkv)$/i.test(p.fileName)) throw new Error("Upload a video file (MP4, MOV, M4V, WEBM or MKV).");
  const [row] = await db
    .insert(schema.videoPackages)
    .values({
      title: p.fileName.replace(/\.[^.]+$/, "").slice(0, 300),
      source: "upload",
      fileName: p.fileName.slice(0, 300),
      sizeBytes: p.size,
      notes: p.notes?.trim() || null,
      platforms: cleanPlatforms(p.platforms),
      log: [logEntry("upload", `Started uploading ${p.fileName} (${Math.round(p.size / 1e6)} MB)`)],
    })
    .returning();
  await savePackage(row!.id, { filePath: videoPath(row!) });
  return row!;
}

/** One piece of the upload. Pieces must arrive in order; a resend of a piece we have is ignored. */
export async function receiveChunk(id: string, offset: number, bytes: Uint8Array): Promise<{ received: number; done: boolean }> {
  const row = await getPackage(id);
  if (!row) throw new Error("No such package.");
  if (row.status !== "waiting_file") return { received: row.sizeBytes ?? 0, done: true };
  const file = videoPath(row);
  await mkdir(packageDir(id), { recursive: true });
  let have = await fileSize(file);
  if (offset > have) throw new Error(`Missing data: the server has ${have} bytes, this piece starts at ${offset}.`);
  if (offset < have) {
    // A piece sent again after a dropped connection: cut back and take it again.
    await truncate(file, offset);
    have = offset;
  }
  await appendFile(file, bytes);
  const received = have + bytes.length;
  const done = received >= (row.sizeBytes ?? Infinity);
  await savePackage(id, done ? { receivedBytes: received, filePath: file, status: "queued" } : { receivedBytes: received }, done ? logEntry("upload", "Video received") : undefined);
  if (done) kickPackage(id);
  return { received, done };
}

/** Telegram / admin: "grab it from Drive". */
export async function createDrivePackage(p: {
  url: string;
  notes?: string | null;
  title?: string | null;
  platforms?: string[];
  fileName?: string;
  /** From the Drive folder: "draft" = YouTube Private draft, Instagram waits for "Post to Instagram". */
  publishMode?: "draft";
  sourceDoc?: string;
  driveVideoId?: string;
}) {
  await ensureSchemaPatches();
  if (!driveFileId(p.url)) throw new Error("That isn't a Google Drive file link. In Drive: Share → Copy link.");
  const [row] = await db
    .insert(schema.videoPackages)
    .values({
      title: (p.title?.trim() || "Drive video").slice(0, 300),
      source: "drive",
      sourceUrl: p.url.slice(0, 1000),
      fileName: (p.fileName || "drive-video.mp4").slice(0, 300),
      notes: p.notes?.trim() || null,
      platforms: cleanPlatforms(p.platforms),
      status: "downloading",
      publishMode: p.publishMode ?? null,
      sourceDoc: p.sourceDoc ?? null,
      driveVideoId: p.driveVideoId ?? null,
      log: [logEntry("drive", p.sourceDoc ? "Found the reel and your upload package doc in Drive. Getting the video" : "Getting the video from Google Drive")],
    })
    .returning();
  kickPackage(row!.id);
  return row!;
}

export async function approvePackage(id: string, publishAt?: Date | null) {
  const row = await getPackage(id);
  if (!row) throw new Error("No such package.");
  if (row.status !== "ready" && !(row.status === "failed" && row.approvedAt)) throw new Error(`It isn't waiting for approval (${STATUS_LABEL[row.status] ?? row.status}).`);
  if (!row.content) throw new Error("The package isn't written yet.");
  if (row.publishMode === "draft") publishAt = null; // drafts: YouTube stays Private, nothing is scheduled
  if (publishAt && publishAt.getTime() < Date.now() + 15 * 60_000) throw new Error("Pick a time at least 15 minutes from now.");
  await savePackage(
    id,
    { status: "publishing", approvedAt: new Date(), publishAt: publishAt ?? null, attempts: 0, error: null },
    logEntry("approve", row.publishMode === "draft" ? "Approved: saving to YouTube as a Private draft" : publishAt ? `Approved, scheduled for ${publishAt.toISOString()}` : "Approved: publishing now"),
  );
  kickPackage(id);
}

/**
 * Kalyan OKs the pictures (on Telegram, by number): those become the chosen thumbnail and cover, then the package is
 * approved straight away (drafts: YouTube Private draft; others: published as approvePackage does).
 */
export async function approvePictures(id: string, pick: { thumbnail?: number | null; cover?: number | null }, publishAt?: Date | null) {
  const row = await getPackage(id);
  if (!row) throw new Error("No such package.");
  if (row.status !== "ready") throw new Error(`It isn't waiting for your OK (${STATUS_LABEL[row.status] ?? row.status}).`);
  const imgs = await numberedImages(id);
  const chosen: string[] = [];
  for (const kind of ["thumbnail", "cover"] as const) {
    const n = pick[kind];
    if (n == null) {
      const current = imgs.find((i) => i.kind === kind && i.chosen);
      if (current) chosen.push(`${kind} ${current.number}`);
      continue;
    }
    const img = imgs.find((i) => i.kind === kind && i.number === n);
    if (!img) throw new Error(`There's no ${kind} ${n}. There are ${imgs.filter((i) => i.kind === kind).length} ${kind}s.`);
    await chooseImage(id, img.id);
    chosen.push(`${kind} ${n}`);
  }
  await addLog(id, "approve", `You OK'd the pictures: ${chosen.join(" and ") || "the chosen ones"}`);
  await approvePackage(id, publishAt);
  return { chosen };
}

/** Drafts mode: post the Reel that's been waiting, now ("Post to Instagram"). */
export async function postToInstagram(id: string) {
  const row = await getPackage(id);
  if (!row) throw new Error("No such package.");
  if (row.instagramMediaId) throw new Error("It's already on Instagram.");
  if (row.publishMode !== "draft" || row.status !== "published") throw new Error("This package isn't waiting for Instagram.");
  if (!row.platforms.includes("instagram")) throw new Error("Instagram isn't ticked for this package.");
  await savePackage(id, { status: "publishing", publishMode: "instagram_now", attempts: 0, error: null }, logEntry("approve", "Posting the Reel to Instagram now"));
  kickPackage(id);
}

/** After a failure: go back to the step that stopped and try again. */
export async function retryPackage(id: string) {
  const row = await getPackage(id);
  if (!row || row.status !== "failed") throw new Error("Only a stopped package can be retried.");
  const lastFail = [...row.log].reverse().find((l) => l.ok === false);
  const step = lastFail && STATUS_LABEL[lastFail.step] ? lastFail.step : row.content ? "thumbnails" : row.transcript ? "analysing" : "queued";
  await savePackage(id, { status: step, attempts: 0, error: null, lockedUntil: null }, logEntry("retry", `Trying again from: ${STATUS_LABEL[step] ?? step}`));
  kickPackage(id);
}

export async function deletePackage(id: string) {
  await removePackageFiles(id).catch(() => undefined);
  // Its guide pages: hidden ones go; published ones stay on the site (now as normal pages).
  await db.delete(schema.resources).where(and(eq(schema.resources.packageId, id), eq(schema.resources.published, false)));
  await db.update(schema.resources).set({ packageId: null }).where(eq(schema.resources.packageId, id));
  await db.delete(schema.videoPackages).where(eq(schema.videoPackages.id, id));
}

/** Kalyan's own edits on the page (no AI). */
export async function editContent(id: string, patch: { youtube?: Partial<PackageContent["youtube"]>; instagram?: Partial<PackageContent["instagram"]>; resources?: PackageContent["resources"]; platforms?: string[] }) {
  const row = await getPackage(id);
  if (!row?.content) throw new Error("Nothing to edit yet.");
  if (row.status === "published" || row.status === "publishing") throw new Error("It's already published; change it on YouTube / Instagram.");
  const content: PackageContent = {
    ...row.content,
    youtube: { ...row.content.youtube, ...patch.youtube },
    instagram: { ...row.content.instagram, ...patch.instagram },
    resources: patch.resources ?? row.content.resources,
  };
  await savePackage(id, { content, title: content.youtube.title, ...(patch.platforms ? { platforms: cleanPlatforms(patch.platforms) } : {}) });
  await syncSiteResources(id, content);
}

export type RedoPart = "youtube" | "instagram" | "resources" | "thumbnails";

/** "Redo with feedback": the writer rewrites one part, the reviewer checks it again. Runs in the background. */
export async function redoPart(id: string, part: RedoPart, feedback: string) {
  const row = await getPackage(id);
  if (!row?.content || !row.transcript || !row.analysis) throw new Error("The package isn't written yet.");
  if (row.status !== "ready" && row.status !== "failed") throw new Error("Wait until it's ready for your OK.");
  if (row.lockedUntil && row.lockedUntil > new Date()) throw new Error("Hermes is already working on it.");
  await savePackage(id, { lockedUntil: new Date(Date.now() + 20 * 60_000) }, logEntry("redo", `Redoing ${part}${feedback ? `: “${feedback.slice(0, 200)}”` : ""}`));
  void (async () => {
    try {
      await runRedo(row, part, feedback);
    } catch (error) {
      await addLog(id, "redo", `Couldn't redo ${part}: ${(error as Error).message}`, false);
    } finally {
      await savePackage(id, { lockedUntil: null });
    }
  })();
}

async function runRedo(row: PackageRow, part: RedoPart, feedback: string) {
  const meta = { fileName: row.fileName ?? row.title, durationSec: row.durationSec ?? 0, format: (row.format === "short" ? "short" : "long") as "short" | "long", platforms: row.platforms, notes: row.notes };
  const transcript = row.transcript!;
  const analysis = row.analysis!;
  let content = row.content!;
  const reviews = { ...row.reviews };
  const verdict = (r: { pass: boolean; score: number; problems: string[] }): PackageReview => ({ verdict: r.pass ? "fixed" : "needs_you", score: r.score, notes: r.problems, at: new Date().toISOString() });
  if (part === "thumbnails") {
    const { made, failed } = await makeImages(row, feedback);
    await addLog(row.id, "redo", made ? `Made ${made} new pictures${failed.length ? ` (${failed.length} failed)` : ""}` : `No new pictures: ${failed[0] ?? "unknown error"}`, made > 0);
    if (made) await sendPicturesForOk({ packageId: row.id, title: row.title, draft: row.publishMode === "draft", heading: "📸 New pictures" }).catch(() => false);
    return;
  }
  if (part === "resources") {
    const { resources } = await writeResources(db, { meta, transcript, analysis, feedback: feedback || "Make it better.", current: content.resources });
    content = { ...content, resources };
    reviews.resources = verdict(await reviewPart(db, { part: "resources", data: resources, transcript, analysis }));
  } else {
    const links = await planResourceLinks(row.id, analysis, content);
    const { listing } = await writeListing(db, { meta, transcript, analysis, links, siteUrl: siteUrl(), feedback: `${part}: ${feedback || "Make it better."} (keep the other platform's text as it is)`, current: { youtube: content.youtube, instagram: content.instagram, checks: content.checks } });
    content = { ...content, [part]: listing[part], checks: listing.checks };
    reviews[part] = verdict(await reviewPart(db, { part, data: content[part], transcript, analysis }));
  }
  await syncSiteResources(row.id, content);
  await savePackage(row.id, { content, reviews, title: content.youtube.title }, logEntry("redo", `Rewrote ${part}; reviewer score ${reviews[part]?.score ?? "?"}`));
}

export async function chooseImage(id: string, imageId: string) {
  const [img] = await db.select({ kind: schema.packageImages.kind }).from(schema.packageImages).where(and(eq(schema.packageImages.id, imageId), eq(schema.packageImages.packageId, id)));
  if (!img || img.kind === "frame") throw new Error("No such picture.");
  await db.update(schema.packageImages).set({ chosen: false }).where(and(eq(schema.packageImages.packageId, id), eq(schema.packageImages.kind, img.kind)));
  await db.update(schema.packageImages).set({ chosen: true }).where(eq(schema.packageImages.id, imageId));
}

/** Kalyan's own thumbnail or cover. */
export async function addOwnImage(id: string, kind: "thumbnail" | "cover", dataUrl: string) {
  if (!/^data:image\/(png|jpe?g|webp);base64,/.test(dataUrl)) throw new Error("Upload a PNG, JPG or WEBP picture.");
  if (dataUrl.length > 8_000_000) throw new Error("That picture is too big (max about 6 MB).");
  await db.update(schema.packageImages).set({ chosen: false }).where(and(eq(schema.packageImages.packageId, id), eq(schema.packageImages.kind, kind)));
  await db.insert(schema.packageImages).values({ packageId: id, kind, data: dataUrl, prompt: "Uploaded by you", chosen: true });
  await addLog(id, "pictures", `You added your own ${kind}`);
}

/** Run a stuck package right now (e.g. from Hermes). */
export async function nudgePackage(id: string) {
  await advancePackage(id);
}
