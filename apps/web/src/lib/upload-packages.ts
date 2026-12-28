import { desc, eq, getTableColumns, gte, inArray } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { setAttachment, type StoredFile } from "@/lib/video-files";
import { bigFilePath, removeFile } from "@/lib/big-files";
import { bestMatches, clearPromptLibraryCache, parseUploadPackage, splitKeywords, type PlannedPost } from "@yaos/comment-bot";

/**
 * Upload packages: Claude's per-video posting notes, imported once. Each video in a package that
 * offers something in the comments becomes a planned post. As soon as the real video shows up
 * (now, or in the hourly sync), its card gets the keyword and prompt and its bot is switched on.
 */

type PlannedRow = typeof schema.plannedPosts.$inferSelect;
type VideoRow = typeof schema.videos.$inferSelect;

/** Planned posts keep looking for their videos this long after import. */
const LOOK_FOR_DAYS = 45;

export interface ImportSummary {
  added: { label: string; keywords: string[] }[];
  skipped: { label: string; reason: string }[];
  applied: string[];
}

export async function importUploadPackage(markdown: string): Promise<ImportSummary> {
  await ensureSchemaPatches();
  const parsed = parseUploadPackage(markdown);
  const existing = await db.select().from(schema.plannedPosts);
  const added: ImportSummary["added"] = [];
  for (const post of parsed.posts) {
    // Importing the same package twice updates the earlier copy instead of adding a duplicate.
    const same = existing.find((e) => e.label === post.label && (e.youtubeTitle ?? "") === (post.youtubeTitle ?? ""));
    const values = {
      label: post.label.slice(0, 300),
      youtubeTitle: post.youtubeTitle?.slice(0, 300) ?? null,
      instagramCaption: post.instagramCaption,
      keywords: post.keywords.join(", ").slice(0, 300),
      promptName: post.promptName?.slice(0, 200) ?? null,
      prompt: post.prompt!,
      extraLink: post.extraLink?.slice(0, 500) ?? null,
      updatedAt: new Date(),
    };
    if (same) await db.update(schema.plannedPosts).set(values).where(eq(schema.plannedPosts.id, same.id));
    else await db.insert(schema.plannedPosts).values(values);
    added.push({ label: post.label, keywords: post.keywords });
  }
  const applied = await applyPlannedPosts();
  return { added, skipped: parsed.skipped, applied };
}

function asPost(row: PlannedRow): PlannedPost {
  return {
    label: row.label,
    youtubeTitle: row.youtubeTitle,
    instagramCaption: row.instagramCaption,
    keywords: splitKeywords(row.keywords),
    promptName: row.promptName,
    prompt: row.prompt,
    extraLink: row.extraLink,
  };
}

/**
 * Put a planned post onto a video. A prompt you already gave the video by hand is never replaced;
 * the post just notes that.
 */
/** The file attached to a planned post, if any. */
function fileOf(row: PlannedRow): StoredFile | null {
  if (!row.attachmentName) return null;
  const base = { name: row.attachmentName, type: row.attachmentType ?? "application/octet-stream", size: row.attachmentSize ?? 0 };
  // Big files (over 5 MB) are on the server disk instead of in the row.
  return row.attachmentData ? { ...base, base64: row.attachmentData } : { ...base, path: bigFilePath("planned", row.id) };
}

/** The video's prompt came from this planned post (so its file may go there too). */
function filledBy(row: PlannedRow, video: VideoRow): boolean {
  return video.promptSource === "package" && video.prompt === row.prompt;
}

async function applyTo(row: PlannedRow, video: VideoRow): Promise<string> {
  const name = `${video.platform === "YOUTUBE" ? "YouTube" : "Instagram"} “${video.title.slice(0, 60)}”`;
  const hasOwnPrompt = Boolean(video.prompt?.trim() || video.attachmentName) && !filledBy(row, video);
  let note: string;
  if (hasOwnPrompt) {
    note = `${name} already had its own prompt, so it was left as is.`;
  } else {
    const keywords = [...new Set([...splitKeywords(video.keyword), ...splitKeywords(row.keywords)])];
    await db
      .update(schema.videos)
      .set({
        keyword: keywords.join(", "),
        prompt: row.prompt,
        promptSource: "package",
        promptFilename: null,
        resourceTitle: video.resourceTitle ?? row.promptName,
        extraLink: video.extraLink ?? row.extraLink,
        botEnabled: true,
        updatedAt: new Date(),
      })
      .where(eq(schema.videos.id, video.id));
    const file = fileOf(row);
    if (file) await setAttachment(video.id, file);
    note = `Set up ${name}: ${keywords.join(", ")}${file ? `, download “${file.name}”` : ""} and bot on.`;
  }
  await db
    .update(schema.plannedPosts)
    .set({ matchedVideoIds: [...row.matchedVideoIds, video.id], note, updatedAt: new Date() })
    .where(eq(schema.plannedPosts.id, row.id));
  row.matchedVideoIds = [...row.matchedVideoIds, video.id];
  return note;
}

/** Match waiting planned posts to videos that have appeared. Returns what was done, for logs and the page. */
export async function applyPlannedPosts(): Promise<string[]> {
  await ensureSchemaPatches();
  const since = new Date(Date.now() - LOOK_FOR_DAYS * 86_400_000);
  const [rows, videos] = await Promise.all([
    db.select().from(schema.plannedPosts).where(gte(schema.plannedPosts.createdAt, since)).orderBy(desc(schema.plannedPosts.createdAt)),
    db.select().from(schema.videos).where(eq(schema.videos.hidden, false)),
  ]);
  const claimed = new Set(rows.flatMap((r) => r.matchedVideoIds));
  const done: string[] = [];
  for (const row of rows) {
    const platformsDone = new Set(videos.filter((v) => row.matchedVideoIds.includes(v.id)).map((v) => v.platform));
    const open = videos.filter((v) => !claimed.has(v.id) && !platformsDone.has(v.platform));
    for (const video of bestMatches(asPost(row), open)) {
      done.push(await applyTo(row, video));
      claimed.add(video.id);
    }
  }
  if (done.length) clearPromptLibraryCache();
  return done;
}

/** The creator picked the video by hand. */
export async function linkPlannedPost(postId: string, videoId: string): Promise<string> {
  const [row] = await db.select().from(schema.plannedPosts).where(eq(schema.plannedPosts.id, postId));
  const [video] = await db.select().from(schema.videos).where(eq(schema.videos.id, videoId));
  if (!row || !video) throw new Error("That package item or video no longer exists. Refresh the page.");
  if (row.matchedVideoIds.includes(video.id)) return "Already linked.";
  // Replace an earlier match on the same platform (it was the wrong video): undo what it filled in there.
  const earlier = await db.select().from(schema.videos).where(eq(schema.videos.platform, video.platform));
  for (const wrong of earlier.filter((v) => row.matchedVideoIds.includes(v.id))) {
    if (filledBy(row, wrong)) {
      if (row.attachmentName && wrong.attachmentName === row.attachmentName) await setAttachment(wrong.id, null);
      await db
        .update(schema.videos)
        .set({ keyword: null, prompt: null, promptSource: null, resourceTitle: null, botEnabled: false, updatedAt: new Date() })
        .where(eq(schema.videos.id, wrong.id));
    }
    row.matchedVideoIds = row.matchedVideoIds.filter((id) => id !== wrong.id);
  }
  const note = await applyTo(row, video);
  clearPromptLibraryCache();
  return note;
}

/** Planned posts for the page, without the attached files' bytes. */
export async function listPlannedPosts(): Promise<Omit<PlannedRow, "attachmentData">[]> {
  await ensureSchemaPatches();
  const { attachmentData: _skip, ...columns } = getTableColumns(schema.plannedPosts);
  return db.select(columns).from(schema.plannedPosts).orderBy(desc(schema.plannedPosts.createdAt)).catch(() => []);
}

/**
 * Attach (or with null, remove) the file viewers download for a planned post. Videos it already
 * set up get the file straight away; videos found later get it when they're set up.
 */
export async function setPlannedPostFile(postId: string, file: StoredFile | null): Promise<string> {
  await ensureSchemaPatches();
  const [row] = await db.select().from(schema.plannedPosts).where(eq(schema.plannedPosts.id, postId));
  if (!row) throw new Error("That package item no longer exists. Refresh the page.");
  const oldName = row.attachmentName;
  // A big file is already in place on disk (the upload route puts it there); anything else clears it.
  if (!file?.path) await removeFile(bigFilePath("planned", postId));
  await db
    .update(schema.plannedPosts)
    .set({ attachmentName: file?.name ?? null, attachmentType: file?.type ?? null, attachmentSize: file?.size ?? null, attachmentData: file?.base64 ?? null, updatedAt: new Date() })
    .where(eq(schema.plannedPosts.id, postId));
  const videos = row.matchedVideoIds.length ? await db.select().from(schema.videos).where(inArray(schema.videos.id, row.matchedVideoIds)) : [];
  let done = 0;
  for (const video of videos) {
    // Only videos this post filled in; a file you gave a video by hand is never replaced.
    const ours = filledBy(row, video) && (!video.attachmentName || video.attachmentName === oldName);
    if (!ours) continue;
    await setAttachment(video.id, file);
    done++;
  }
  clearPromptLibraryCache();
  if (!file) return done ? "File removed." : "File removed from this package item.";
  if (done) return `“${file.name}” is now the download on ${done === 1 ? "the post" : `${done} posts`}.`;
  if (videos.length) return `Saved, but the post already has its own prompt or file, so it wasn't changed. To use this file there, upload it in the post's edit panel on the Videos page.`;
  return `“${file.name}” will be the download once the post is found.`;
}

export async function deletePlannedPost(id: string): Promise<void> {
  await removeFile(bigFilePath("planned", id)).catch(() => undefined);
  await db.delete(schema.plannedPosts).where(eq(schema.plannedPosts.id, id));
}
