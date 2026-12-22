import { desc, eq } from "drizzle-orm";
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
const MAX_GUIDE_BYTES = 15 * 1024 * 1024;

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
  const re = /<div class="flip-entry" id="entry-([\w-]+)"[\s\S]*?flip-entry-title">([^<]*)</g;
  for (let m = re.exec(html); m; m = re.exec(html)) out.push({ id: m[1]!, name: decodeHtml(m[2]!).trim() });
  return out;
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
  return ext in GUIDE_TYPES;
}

/** Pair each video with its guide: same name key first, else the same episode code (R34). */
export function pairFiles(entries: DriveEntry[]): { video: DriveEntry; key: string; guide: DriveEntry | null }[] {
  const videos = entries.filter((e) => VIDEO_EXT.test(e.name));
  const guides = entries.filter((e) => isGuide(e.name));
  return videos.map((video) => {
    const key = matchKeyOf(video.name);
    const code = codeOf(key);
    const guide =
      guides.find((g) => matchKeyOf(g.name) === key) ?? (code ? guides.find((g) => codeOf(matchKeyOf(g.name)) === code) : undefined) ?? null;
    return { video, key, guide };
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

async function download(fileId: string): Promise<Buffer> {
  const res = await fetch(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`, { redirect: "follow", cache: "no-store" });
  if (!res.ok) throw new Error(`Drive download failed (${res.status})`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_GUIDE_BYTES) throw new Error("The guide is over 15 MB");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_GUIDE_BYTES) throw new Error("The guide is over 15 MB");
  // A sign-in or "can't scan for viruses" page instead of the file.
  if (/^\s*<(!doctype|html)/i.test(buf.subarray(0, 64).toString("utf8"))) throw new Error("Drive sent a web page instead of the file. Is the guide shared?");
  return buf;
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

async function fetchGuide(guide: DriveEntry): Promise<{ guideFileId: string; guideName: string; guideType: string; guideData: string; text: string }> {
  const buf = await download(guide.id);
  const ext = guide.name.toLowerCase().split(".").pop() ?? "";
  return { guideFileId: guide.id, guideName: guide.name, guideType: GUIDE_TYPES[ext] ?? "application/octet-stream", guideData: buf.toString("base64"), text: await guideText(buf, guide.name) };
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
  problems: string[];
}

/** Read the folder now: add new videos (waiting for OK) and guides that were missing or replaced. */
export async function scanDriveFolder(): Promise<ScanResult> {
  const { folderId } = await driveSettings();
  const entries = await listFolder(folderId);
  const existing = await db
    .select({ id: schema.driveVideos.id, driveFileId: schema.driveVideos.driveFileId, guideFileId: schema.driveVideos.guideFileId, title: schema.driveVideos.title })
    .from(schema.driveVideos);
  const byFile = new Map(existing.map((r) => [r.driveFileId, r]));
  const result: ScanResult = { files: entries.length, added: [], guidesAdded: [], problems: [] };

  for (const { video, key, guide } of pairFiles(entries)) {
    const row = byFile.get(video.id);
    if (row) {
      // A guide that wasn't there before, or was replaced by a new file.
      if (guide && guide.id !== row.guideFileId) {
        try {
          const g = await fetchGuide(guide);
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
    await db.insert(schema.driveVideos).values({
      driveFileId: video.id,
      fileName: video.name.slice(0, 300),
      matchKey: key.slice(0, 300),
      slug: await uniqueSlug(slugify(title)),
      title: title.slice(0, 300),
      summary: fromGuide.summary,
      portrait: await isPortrait(video.id),
      ...(g ? { guideFileId: g.guideFileId, guideName: g.guideName.slice(0, 300), guideType: g.guideType, guideData: g.guideData } : {}),
    });
    result.added.push(title);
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
