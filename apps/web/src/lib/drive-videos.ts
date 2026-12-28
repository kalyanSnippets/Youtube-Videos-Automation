import { desc, eq } from "drizzle-orm";
import { copyDriveZip } from "@/lib/zip-files";
import { randomUUID } from "node:crypto";
import { open, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { bigFilePath, MAX_BIG_BYTES, MAX_BIG_TEXT, moveFile, removeFile, streamToFile } from "@/lib/big-files";
import { mediaDir } from "@/lib/packages/media";
import { announceGate } from "@yaos/agents";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { recordEvent } from "@/lib/events";

/**
 * Finished videos from Kalyan's Google Drive folder. Every 12 hours (and on "Check now") the folder
 * is read, each video is paired with its setup guide by file name (R34_Rattle_v2.mp4 +
 * R34_Rattle_setup_guide.pdf), and new ones wait for his OK before they show in the public
 * Video library (/library). Videos play from Drive; guides are copied here.
 *
 * The folder must be shared as "Anyone with the link: Viewer": it's read without a Google sign-in.
 */

type DriveVideoRow = typeof schema.driveVideos.$inferSelect;

/** The folder Kalyan gave first. Change it on the Drive videos page. */
export const DEFAULT_DRIVE_FOLDER = "1Ox50hy4yJktRw0wfYDrRuBzNUNC86we4";
export const CHECK_EVERY_MS = 12 * 60 * 60 * 1000;
/** Guides up to 5 MB stay in the database; bigger ones (up to 500 MB) go on the server disk. */
const SMALL_GUIDE_BYTES = 5 * 1024 * 1024;
/** The guide's text (for the title and summary) is only read from files up to this size. */
const READ_TEXT_BYTES = 40 * 1024 * 1024;

const VIDEO_EXT = /\.(mp4|mov|m4v|webm|mkv|avi)$/i;
const GUIDE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  md: "text/markdown; charset=utf-8",
  txt: "text/plain; charset=utf-8",
};

export interface DriveEntry {
  id: string;
  name: string;
  /** A sub-folder, a Google Doc, or any other file. */
  kind?: "folder" | "doc" | "file";
}

/** "https://drive.google.com/drive/folders/ABC?usp=…" or "ABC" -> "ABC". */
export function folderIdFrom(input: string): string | null {
  const t = input.trim();
  const m = t.match(/\/folders\/([\w-]{10,})/) ?? t.match(/[?&]id=([\w-]{10,})/) ?? t.match(/^([\w-]{10,})$/);
  return m ? m[1]! : null;
}

export function folderUrl(id: string): string {
  return `https://drive.google.com/drive/folders/${id}`;
}

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

/** The files in a shared folder (top level), from Drive's public folder view. */
export async function listFolder(folderId: string): Promise<DriveEntry[]> {
  const res = await fetch(`https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}`, { redirect: "follow", cache: "no-store" });
  if (res.status === 401 || res.status === 403 || res.status === 404) {
    throw new Error('Can\'t open the Drive folder. In Drive, set it to "Anyone with the link: Viewer".');
  }
  if (!res.ok) throw new Error(`Google Drive answered ${res.status}. Try again later.`);
  return parseFolderHtml(await res.text());
}

export function parseFolderHtml(html: string): DriveEntry[] {
  const out: DriveEntry[] = [];
  // One block per item: <div class="flip-entry" id="entry-ID"> … <a href="LINK"> … flip-entry-title">NAME<
  for (const block of html.split('<div class="flip-entry" id="entry-').slice(1)) {
    const id = block.match(/^([\w-]+)"/)?.[1];
    const name = block.match(/flip-entry-title">([^<]*)</)?.[1];
    if (!id || name === undefined) continue;
    const href = block.match(/<a href="([^"]*)"/)?.[1] ?? "";
    const kind = /\/drive\/folders\//.test(href) ? "folder" : /docs\.google\.com\/document\//.test(href) ? "doc" : "file";
    out.push({ id, name: decodeHtml(name).trim(), kind });
  }
  return out;
}

/** "R34_Rattle_upload_package" (a Google Doc, or a .md / .txt / .docx file). */
export function isPackageDoc(e: DriveEntry): boolean {
  return /upload[\s_-]*package/i.test(e.name) && (e.kind === "doc" || /\.(md|txt|docx)$/i.test(e.name));
}

/** The folder and its sub-folders (one per reel), each as its own group of files. */
export async function listFolderGroups(folderId: string): Promise<DriveEntry[][]> {
  const top = await listFolder(folderId);
  const groups: DriveEntry[][] = [top.filter((e) => e.kind !== "folder")];
  for (const f of top.filter((e) => e.kind === "folder").slice(0, 200)) {
    const inner = await listFolder(f.id).catch(() => []);
    if (inner.length) groups.push(inner.filter((e) => e.kind !== "folder"));
  }
  return groups;
}

/** "R34_Rattle_v2.mp4" and "R34_Rattle_setup_guide.pdf" -> "r34_rattle". */
export function matchKeyOf(name: string): string {
  return name
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[\s_-]*(setup[\s_-]*)?guide$/i, "")
    .replace(/[\s_-]*(final|v\d+)$/i, "")
    .trim()
    .replace(/[\s_-]+/g, "_")
    .toLowerCase();
}

/** "r34_rattle" -> "r34" (the episode code), when there is one. */
function codeOf(key: string): string | null {
  return key.match(/^([a-z]{0,4}\d+)(?=[\s_-]|$)/)?.[1] ?? null;
}

export function isGuide(name: string): boolean {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  return ext in GUIDE_TYPES && !/upload[\s_-]*package/i.test(name);
}

/** Pair each video with its guide: same name key first, else the same episode code (R34). */
export function pairFiles(entries: DriveEntry[]): { video: DriveEntry; key: string; guide: DriveEntry | null; packageDoc: DriveEntry | null; zip: DriveEntry | null }[] {
  const videos = entries.filter((e) => e.kind !== "doc" && VIDEO_EXT.test(e.name));
  const guides = entries.filter((e) => e.kind !== "doc" && isGuide(e.name));
  const docs = entries.filter(isPackageDoc);
  const zips = entries.filter((e) => e.kind !== "doc" && /\.zip$/i.test(e.name));
  const keyOf = (n: string) => matchKeyOf(n.replace(/[\s_-]*upload[\s_-]*package$/i, ""));
  const match = <T extends DriveEntry>(list: T[], key: string, code: string | null, k: (n: string) => string) =>
    list.find((g) => k(g.name) === key) ?? (code ? list.find((g) => codeOf(k(g.name)) === code) : undefined) ?? null;
  return videos.map((video) => {
    const key = matchKeyOf(video.name);
    const code = codeOf(key);
    // In a reel's own folder, its only package doc belongs to it even if the names differ.
    const packageDoc = match(docs, key, code, keyOf) ?? (videos.length === 1 && docs.length === 1 ? docs[0]! : null);
    // The same for its ZIP of files (R34_Rattle_files.zip).
    const zipKey = (n: string) => matchKeyOf(n.replace(/[\s_-]*(all[\s_-]*)?(files|resources|assets|bundle|project|code)?(\.zip)$/i, "$3"));
    const zip = match(zips, key, code, zipKey) ?? (videos.length === 1 && zips.length === 1 ? zips[0]! : null);
    return { video, key, guide: match(guides, key, code, matchKeyOf), packageDoc, zip };
  });
}

/** "r35_claudefeatures" / "R35_ClaudeFeatures_v2.mp4" -> "Claude Features". */
export function titleFromName(name: string): string {
  const key = name.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[\s_-]*(final|v\d+)$/i, "");
  const words = key
    .replace(/^[A-Za-z]{0,4}\d+[\s_-]+/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  return words || key;
}

/**
 * The guide's own title and one-line summary, from the top of its first page:
 * "AI WITH KALYAN · SETUP GUIDE / Rattle: / Anthropic's Language That Proves / Your Code Is Correct /
 * A Rust-like programming language where…".
 */
export function titleFromGuideText(text: string): { title: string | null; summary: string | null } {
  const lines = text
    .split(/\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    // the header band ("A I W I T H K A L Y A N · S E T U P G U I D E") and stray icons
    .filter((l) => !/setup\s*guide|s e t u p|^[\p{Extended_Pictographic}\s]+$/iu.test(l));
  const titleLines: string[] = [];
  let i = 0;
  for (; i < lines.length && titleLines.length < 4; i++) {
    const l = lines[i]!;
    if (l.length > 70 || /[.!?]$/.test(l)) break;
    titleLines.push(l);
  }
  const title = titleLines.join(" ").replace(/:\s*$/, "").replace(/\s+/g, " ").trim();
  // The summary: the next lines up to the end of that sentence (at most 3 lines), before the byline.
  const parts: string[] = [];
  for (let j = i; j < lines.length && parts.length < 3 && !/^AI with Kalyan/i.test(lines[j]!); j++) {
    parts.push(lines[j]!);
    if (/[.!?]$/.test(lines[j]!)) break;
  }
  const summary = parts.join(" ") || null;
  return {
    title: title && title.length >= 3 && title.length <= 200 ? title : null,
    summary: summary ? summary.slice(0, 400) : null,
  };
}

/** Download a Drive file to a temporary file on disk (streamed, so big guides never sit in memory). */
async function download(fileId: string): Promise<{ tmp: string; size: number }> {
  const tmp = path.join(mediaDir(), "downloads", "files", "drive-guide", `tmp-${randomUUID()}`);
  const url = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
  const size = await streamToFile(url, tmp, MAX_BIG_BYTES, `The guide is over ${MAX_BIG_TEXT}`);
  // A sign-in or "can't scan for viruses" page instead of the file.
  const fh = await open(tmp, "r");
  const head = Buffer.alloc(64);
  await fh.read(head, 0, 64, 0).finally(() => fh.close());
  if (/^\s*<(!doctype|html)/i.test(head.toString("utf8"))) {
    await rm(tmp, { force: true });
    throw new Error("Drive sent a web page instead of the file. Is the guide shared?");
  }
  return { tmp, size };
}

/** Tall or wide, from Drive's thumbnail. Tall when unsure (most are Reels/Shorts). */
async function isPortrait(fileId: string): Promise<boolean> {
  try {
    const res = await fetch(driveThumbUrl(fileId, 320), { redirect: "follow", cache: "no-store" });
    if (!res.ok) return true;
    const sharp = (await import("sharp")).default;
    const m = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    return !(m.width && m.height && m.width > m.height);
  } catch {
    return true;
  }
}

async function guideText(buf: Buffer, name: string): Promise<string> {
  const ext = name.toLowerCase().split(".").pop();
  try {
    if (ext === "pdf") {
      const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default;
      return (await pdfParse(buf)).text;
    }
    if (ext === "docx") {
      const mammoth = (await import("mammoth")).default;
      return (await mammoth.extractRawText({ buffer: buf })).value;
    }
    return buf.toString("utf8").replace(/^#+\s*/gm, "");
  } catch {
    return "";
  }
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_-]+/g, "-")
      .slice(0, 70)
      .replace(/-+$/, "") || "video"
  );
}

async function uniqueSlug(base: string): Promise<string> {
  for (let n = 0; n < 50; n++) {
    const slug = n ? `${base}-${n + 1}` : base;
    const [hit] = await db.select({ id: schema.driveVideos.id }).from(schema.driveVideos).where(eq(schema.driveVideos.slug, slug));
    if (!hit) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

type FetchedGuide = { guideFileId: string; guideName: string; guideType: string; guideData: string | null; text: string; tmp: string | null };

export async function fetchGuide(guide: DriveEntry): Promise<FetchedGuide> {
  const { tmp, size } = await download(guide.id);
  const ext = guide.name.toLowerCase().split(".").pop() ?? "";
  const buf = size <= READ_TEXT_BYTES ? await readFile(tmp) : null;
  const text = buf ? await guideText(buf, guide.name) : "";
  const base = { guideFileId: guide.id, guideName: guide.name, guideType: GUIDE_TYPES[ext] ?? "application/octet-stream", text };
  if (buf && size <= SMALL_GUIDE_BYTES) {
    await rm(tmp, { force: true });
    return { ...base, guideData: buf.toString("base64"), tmp: null };
  }
  return { ...base, guideData: null, tmp };
}

/** Put a big guide's file in place for its row (or clear an old one when the new guide is small). */
async function placeGuide(g: FetchedGuide, rowId: string): Promise<void> {
  if (g.tmp) await moveFile(g.tmp, bigFilePath("drive-guide", rowId));
  else await removeFile(bigFilePath("drive-guide", rowId));
}

export async function driveSettings(): Promise<{ folderId: string; checkedAt: Date | null }> {
  await ensureSchemaPatches();
  const [s] = await db.select({ folderId: schema.siteSettings.driveFolderId, checkedAt: schema.siteSettings.driveCheckedAt }).from(schema.siteSettings).where(eq(schema.siteSettings.id, 1));
  return { folderId: s?.folderId || DEFAULT_DRIVE_FOLDER, checkedAt: s?.checkedAt ?? null };
}

export async function setDriveFolder(folderId: string): Promise<void> {
  await ensureSchemaPatches();
  await db
    .insert(schema.siteSettings)
    .values({ id: 1, driveFolderId: folderId })
    .onConflictDoUpdate({ target: schema.siteSettings.id, set: { driveFolderId: folderId } });
}

async function markChecked(): Promise<void> {
  await db
    .insert(schema.siteSettings)
    .values({ id: 1, driveCheckedAt: new Date() })
    .onConflictDoUpdate({ target: schema.siteSettings.id, set: { driveCheckedAt: new Date() } });
}

export interface ScanResult {
  files: number;
  added: string[];
  guidesAdded: string[];
  /** Reels whose ZIP of files was copied (new or replaced). */
  zips: string[];
  /** Upload packages started from the reels' package docs. */
  packages: string[];
  problems: string[];
}

/** The upload package doc's text (Google Docs come out as Markdown). */
async function readPackageDoc(doc: DriveEntry): Promise<string> {
  if (doc.kind === "doc") {
    const res = await fetch(`https://docs.google.com/document/d/${encodeURIComponent(doc.id)}/export?format=md`, { redirect: "follow", cache: "no-store" });
    if (!res.ok) throw new Error(`can't read the doc (${res.status}). Share it as "Anyone with the link".`);
    const text = await res.text();
    if (/^\s*<(!doctype|html)/i.test(text.slice(0, 64))) throw new Error('can\'t read the doc: share it as "Anyone with the link".');
    return text;
  }
  const { tmp } = await download(doc.id);
  try {
    return await guideText(await readFile(tmp), doc.name);
  } finally {
    await rm(tmp, { force: true });
  }
}

/** Start an Upload Package from the reel's own package doc: YouTube draft + Instagram later. */
async function startDocPackage(row: { id: string; title: string }, video: DriveEntry, doc: DriveEntry): Promise<void> {
  const text = (await readPackageDoc(doc)).trim();
  if (text.length < 200) throw new Error("the upload package doc looks empty");
  const { createDrivePackage } = await import("@/lib/packages/core");
  const pkg = await createDrivePackage({
    url: `https://drive.google.com/file/d/${video.id}/view`,
    title: row.title,
    fileName: video.name,
    notes: "Made from Kalyan's upload package doc in his Drive folder: keep his words and style.",
    platforms: ["youtube", "instagram"],
    publishMode: "draft",
    sourceDoc: text.slice(0, 60_000),
    driveVideoId: row.id,
  });
  await db
    .update(schema.driveVideos)
    .set({ packageFileId: doc.id, packageFileName: doc.name.slice(0, 300), videoPackageId: pkg.id, updatedAt: new Date() })
    .where(eq(schema.driveVideos.id, row.id));
}

/** Read the folder now: add new videos (waiting for OK) and guides that were missing or replaced. */
export async function scanDriveFolder(): Promise<ScanResult> {
  const { folderId } = await driveSettings();
  const groups = await listFolderGroups(folderId);
  const existing = await db
    .select({
      id: schema.driveVideos.id,
      driveFileId: schema.driveVideos.driveFileId,
      guideFileId: schema.driveVideos.guideFileId,
      zipFileId: schema.driveVideos.zipFileId,
      title: schema.driveVideos.title,
      videoPackageId: schema.driveVideos.videoPackageId,
    })
    .from(schema.driveVideos);
  const byFile = new Map(existing.map((r) => [r.driveFileId, r]));
  const result: ScanResult = { files: groups.reduce((n, g) => n + g.length, 0), added: [], guidesAdded: [], zips: [], packages: [], problems: [] };
  const pairs = groups.flatMap((g) => pairFiles(g));

  // Each reel with a package doc gets an Upload Package (once).
  const withPackage = async (row: { id: string; title: string; videoPackageId: string | null }, video: DriveEntry, doc: DriveEntry | null) => {
    if (!doc || row.videoPackageId) return;
    try {
      await startDocPackage(row, video, doc);
      result.packages.push(row.title);
    } catch (error) {
      result.problems.push(`${doc.name}: ${(error as Error).message}`);
    }
  };

  // A reel's ZIP of files: copied to the server when it's new or was replaced.
  const withZip = async (row: { id: string; title: string; zipFileId?: string | null }, zip: DriveEntry | null) => {
    if (!zip || zip.id === row.zipFileId) return;
    try {
      await copyDriveZip(row.id, zip);
      result.zips.push(row.title);
    } catch (error) {
      result.problems.push(`${zip.name}: ${(error as Error).message}`);
    }
  };

  for (const { video, key, guide, packageDoc, zip } of pairs) {
    const row = byFile.get(video.id);
    if (row) {
      await withPackage(row, video, packageDoc);
      await withZip(row, zip);
      // A guide that wasn't there before, or was replaced by a new file.
      if (guide && guide.id !== row.guideFileId) {
        try {
          const g = await fetchGuide(guide);
          await placeGuide(g, row.id);
          await db
            .update(schema.driveVideos)
            .set({ guideFileId: g.guideFileId, guideName: g.guideName, guideType: g.guideType, guideData: g.guideData, updatedAt: new Date() })
            .where(eq(schema.driveVideos.id, row.id));
          result.guidesAdded.push(row.title);
        } catch (error) {
          result.problems.push(`${guide.name}: ${(error as Error).message}`);
        }
      }
      continue;
    }
    let g: Awaited<ReturnType<typeof fetchGuide>> | null = null;
    if (guide) {
      try {
        g = await fetchGuide(guide);
      } catch (error) {
        result.problems.push(`${guide.name}: ${(error as Error).message}`);
      }
    }
    const fromGuide = g ? titleFromGuideText(g.text) : { title: null, summary: null };
    const title = fromGuide.title ?? titleFromName(video.name);
    const [inserted] = await db.insert(schema.driveVideos).values({
      driveFileId: video.id,
      fileName: video.name.slice(0, 300),
      matchKey: key.slice(0, 300),
      slug: await uniqueSlug(slugify(title)),
      title: title.slice(0, 300),
      summary: fromGuide.summary,
      portrait: await isPortrait(video.id),
      ...(g ? { guideFileId: g.guideFileId, guideName: g.guideName.slice(0, 300), guideType: g.guideType, guideData: g.guideData } : {}),
    }).returning({ id: schema.driveVideos.id });
    if (g) await placeGuide(g, inserted!.id);
    result.added.push(title);
    await withPackage({ id: inserted!.id, title, videoPackageId: null }, video, packageDoc);
    await withZip({ id: inserted!.id, title }, zip);
  }
  await markChecked();

  if (result.added.length) {
    const n = result.added.length;
    await recordEvent("video-sync", `Found ${n} new video${n === 1 ? "" : "s"} in Google Drive: ${result.added.join(", ")}`);
    await announceGate(db, {
      title: `🎬 ${n} new video${n === 1 ? "" : "s"} in your Drive folder, waiting for your OK: ${result.added.map((t) => `“${t}”`).join(", ")}`,
      path: `${process.env.SITE_URL ?? ""}/videos/drive`,
    }).catch(() => undefined);
  }
  if (result.packages.length) {
    const n = result.packages.length;
    await recordEvent("packages", `Started ${n} upload package${n === 1 ? "" : "s"} from your Drive package docs: ${result.packages.join(", ")}`);
  }
  if (result.problems.length) await recordEvent("video-sync", `Drive videos: ${result.problems[0]}`, { level: "warn" });
  return result;
}

/** Called every minute; reads the folder only when the last check was 12+ hours ago. */
export async function maybeScanDrive(): Promise<ScanResult | { skipped: string }> {
  const { checkedAt } = await driveSettings();
  if (checkedAt && Date.now() - checkedAt.getTime() < CHECK_EVERY_MS) return { skipped: "checked recently" };
  try {
    return await scanDriveFolder();
  } catch (error) {
    // Don't retry every minute: wait for the next 12-hour slot (or "Check now").
    await markChecked();
    await recordEvent("video-sync", `Drive videos: ${(error as Error).message}`, { level: "warn" });
    throw error;
  }
}

export type DriveVideoAction = "approve" | "hide" | "unapprove" | "save";

/** Approve / hide / move back to waiting, and change the title or summary (admin page and Telegram). */
export async function setDriveVideo(id: string, action: DriveVideoAction, edits: { title?: string; summary?: string | null } = {}): Promise<{ title: string; status: string; slug: string }> {
  await ensureSchemaPatches();
  const [row] = await db.select({ status: schema.driveVideos.status }).from(schema.driveVideos).where(eq(schema.driveVideos.id, id));
  if (!row) throw new Error("That video no longer exists.");
  const set: Partial<typeof schema.driveVideos.$inferInsert> = { updatedAt: new Date() };
  if (edits.title !== undefined) {
    const title = edits.title.trim().slice(0, 300);
    if (!title) throw new Error("Give the video a title.");
    set.title = title;
  }
  if (edits.summary !== undefined) set.summary = edits.summary?.trim().slice(0, 1000) || null;
  if (action === "approve") Object.assign(set, { status: "approved", approvedAt: new Date() });
  if (action === "hide") set.status = "hidden";
  if (action === "unapprove") set.status = "new";
  const [saved] = await db
    .update(schema.driveVideos)
    .set(set)
    .where(eq(schema.driveVideos.id, id))
    .returning({ title: schema.driveVideos.title, status: schema.driveVideos.status, slug: schema.driveVideos.slug });
  return saved!;
}

/** Admin list, without the guide bytes. */
export async function listDriveVideos(): Promise<Omit<DriveVideoRow, "guideData">[]> {
  await ensureSchemaPatches();
  const { guideData: _skip, ...cols } = await import("drizzle-orm").then((m) => m.getTableColumns(schema.driveVideos));
  return db.select(cols).from(schema.driveVideos).orderBy(desc(schema.driveVideos.createdAt));
}

/** Public: approved videos, newest first. */
export async function approvedDriveVideos(): Promise<Omit<DriveVideoRow, "guideData">[]> {
  const all = await listDriveVideos().catch(() => []);
  return all.filter((v) => v.status === "approved").sort((a, b) => (b.approvedAt?.getTime() ?? 0) - (a.approvedAt?.getTime() ?? 0));
}

export function drivePlayerUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${fileId}/preview`;
}

export function driveThumbUrl(fileId: string, width = 640): string {
  return `https://drive.google.com/thumbnail?id=${fileId}&sz=w${width}`;
}
