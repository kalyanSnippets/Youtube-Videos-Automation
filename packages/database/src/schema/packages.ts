import { bigint, boolean, index, integer, jsonb, pgTable, real, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

/**
 * Upload Packages (0021): Kalyan uploads an edited video (or gives a Google Drive link), and Hermes
 * turns it into a ready-to-post YouTube + Instagram package: transcript, analysis, titles,
 * description, tags, hashtags, captions, the resource he promised ("comment WORD"), thumbnails and
 * covers. Every part is checked by an AI reviewer. The video waits as a private draft on YouTube
 * (Instagram has no drafts, so it waits here) until he approves; then it's published.
 */

export interface PackageWord {
  text: string;
  start: number;
  end: number;
}

export interface PackageTranscript {
  language: string | null;
  text: string;
  /** Sentence-ish chunks with start times, for chapters and quotes. */
  segments: { start: number; end: number; text: string }[];
}

export interface PackagePromise {
  /** The word viewers comment, upper-cased, e.g. "SECURE". */
  keyword: string;
  /** What he said he'd send, in his words. */
  promised: string;
  /** Seconds into the video where he said it. */
  at: number;
}

export interface PackageAnalysis {
  summary: string;
  topic: string;
  audience: string;
  /** What the viewer learns or gets, in plain words. */
  takeaways: string[];
  keyMoments: { at: number; label: string }[];
  chapters: { at: number; label: string }[];
  promises: PackagePromise[];
  /** Tools, products, sites and people named in the video. */
  mentions: { name: string; url?: string | null }[];
  /** The 3 strongest moments for a thumbnail, with what's on screen. */
  thumbnailMoments: { at: number; why: string }[];
}

export interface PackageResource {
  keyword: string;
  name: string;
  /** "prompt" | "guide" | "checklist" | "template" | "links" */
  kind: string;
  /** The full resource text (Markdown) sent to viewers and shown on the website. */
  content: string;
  link?: string | null;
  /** Its page on aiwithkalyan.com: /r/<slug> (with a PDF at /r/<slug>/pdf). */
  slug?: string | null;
  /** One line under the title. */
  summary?: string | null;
  /** Small label on top, e.g. "GITHUB GOLDMINE", "SETUP GUIDE", "PROMPT PACK". */
  badge?: string | null;
  /** "Facts checked 4 Dec 2026 against github.com/…". */
  sourceNote?: string | null;
}

export interface PackageContent {
  youtube: {
    titles: { title: string; score: number; why: string }[];
    title: string;
    description: string;
    tags: string[];
    hashtags: string[];
    pinnedComment: string;
    chapters: { at: number; label: string }[];
    category: string;
  };
  instagram: {
    caption: string;
    hashtags: string[];
    coverText: string;
  };
  resources: PackageResource[];
  /** Short notes for Kalyan: things to double-check before posting. */
  checks: string[];
}

export type PackagePart = "analysis" | "youtube" | "instagram" | "resources" | "thumbnails";

export interface PackageReview {
  verdict: "pass" | "fixed" | "needs_you";
  score: number;
  notes: string[];
  at: string;
}

export interface PackageLogEntry {
  at: string;
  step: string;
  message: string;
  ok?: boolean;
}

export const videoPackages = pgTable(
  "video_packages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Working name: the file name until the titles are written. */
    title: varchar("title", { length: 300 }).notNull(),
    /**
     * waiting_file → queued → transcribing → analysing → writing → reviewing → thumbnails →
     * drafting → ready (waits for Kalyan) → publishing → published. Or failed (see error).
     */
    status: varchar("status", { length: 30 }).notNull().default("waiting_file"),
    /** "upload" (admin) or "drive" (Google Drive link, e.g. from Telegram). */
    source: varchar("source", { length: 10 }).notNull().default("upload"),
    sourceUrl: varchar("source_url", { length: 1000 }),
    fileName: varchar("file_name", { length: 300 }),
    /** Where the video sits on the server (MEDIA_DIR). Deleted a while after publishing. */
    filePath: varchar("file_path", { length: 500 }),
    sizeBytes: bigint("size_bytes", { mode: "number" }),
    receivedBytes: bigint("received_bytes", { mode: "number" }).notNull().default(0),
    durationSec: real("duration_sec"),
    width: integer("width"),
    height: integer("height"),
    /** "long" (YouTube only) or "short" (YouTube Short + Instagram Reel). */
    format: varchar("format", { length: 10 }),
    /** Kalyan's notes for Hermes: topic, links to include, anything to avoid. */
    notes: text("notes"),
    /** Which platforms to post on: "youtube", "instagram". */
    platforms: jsonb("platforms").$type<string[]>().notNull().default(["youtube", "instagram"]),
    transcript: jsonb("transcript").$type<PackageTranscript>(),
    analysis: jsonb("analysis").$type<PackageAnalysis>(),
    content: jsonb("content").$type<PackageContent>(),
    reviews: jsonb("reviews").$type<Partial<Record<PackagePart, PackageReview>>>().notNull().default({}),
    log: jsonb("log").$type<PackageLogEntry[]>().notNull().default([]),
    error: text("error"),
    /** A worker owns the package until this time (so the minute tick doesn't run it twice). */
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    attempts: integer("attempts").notNull().default(0),
    youtubeVideoId: varchar("youtube_video_id", { length: 40 }),
    /** "private" draft, "public", or "scheduled". */
    youtubePrivacy: varchar("youtube_privacy", { length: 20 }),
    instagramMediaId: varchar("instagram_media_id", { length: 60 }),
    instagramPermalink: varchar("instagram_permalink", { length: 300 }),
    /** When to go public (null = straight away on approval). */
    publishAt: timestamp("publish_at", { withTimezone: true }),
    plannedPostId: uuid("planned_post_id"),
    /**
     * null = approving publishes everywhere. "draft" = approving uploads to YouTube as Private and the
     * Instagram Reel waits for "Post to Instagram" ("instagram_now" once that's pressed).
     */
    publishMode: varchar("publish_mode", { length: 20 }),
    /** Kalyan's own upload package (text from the Drive folder's doc): used instead of writing a new one. */
    sourceDoc: text("source_doc"),
    /** The Drive video (drive_videos) this package came from. */
    driveVideoId: uuid("drive_video_id"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ statusIdx: index("video_packages_status_idx").on(t.status) }),
);

/** Thumbnails (16:9) and Instagram covers (9:16), plus frames taken from the video. */
export const packageImages = pgTable(
  "package_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    packageId: uuid("package_id")
      .notNull()
      .references(() => videoPackages.id, { onDelete: "cascade" }),
    /** "thumbnail" | "cover" | "frame" */
    kind: varchar("kind", { length: 20 }).notNull(),
    /** data: URL (PNG/JPEG). */
    data: text("data").notNull(),
    prompt: text("prompt"),
    /** Seconds into the video, for frames. */
    at: real("at"),
    chosen: boolean("chosen").notNull().default(false),
    review: jsonb("review").$type<{ score: number; notes: string[] }>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ packageIdx: index("package_images_package_idx").on(t.packageId, t.kind) }),
);

/**
 * Thumbnail Studio (0027): Kalyan pastes any YouTube link and gets 3 thumbnail concepts made with his Thumbnail
 * Director guide (same picture maker as Upload Packages). He can download one or set it on that YouTube video.
 */
export interface ThumbnailJobVideo {
  channel: string;
  publishedAt: string | null;
  durationSec: number;
  isShort: boolean;
  /** Whether the transcript came from the captions (his own videos), else only the title, description and notes. */
  transcriptFrom: "captions" | "none";
  currentThumb: string | null;
}

export const thumbnailJobs = pgTable(
  "thumbnail_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    youtubeId: varchar("youtube_id", { length: 20 }).notNull(),
    title: varchar("title", { length: 300 }).notNull().default(""),
    description: text("description"),
    notes: text("notes"),
    /** queued → reading → thinking → drawing → ready | failed */
    status: varchar("status", { length: 20 }).notNull().default("queued"),
    video: jsonb("video").$type<ThumbnailJobVideo>(),
    transcript: jsonb("transcript").$type<PackageTranscript>(),
    analysis: jsonb("analysis").$type<PackageAnalysis>(),
    /** Feedback for the next round of pictures ("redo"). */
    feedback: text("feedback"),
    error: text("error"),
    attempts: integer("attempts").notNull().default(0),
    log: jsonb("log").$type<PackageLogEntry[]>().notNull().default([]),
    /** Set when a picture was put on the YouTube video. */
    appliedImageId: uuid("applied_image_id"),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ statusIdx: index("thumbnail_jobs_status_idx").on(t.status) }),
);

export const thumbnailImages = pgTable(
  "thumbnail_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => thumbnailJobs.id, { onDelete: "cascade" }),
    /** "thumbnail" */
    kind: varchar("kind", { length: 20 }).notNull(),
    data: text("data").notNull(),
    prompt: text("prompt"),
    chosen: boolean("chosen").notNull().default(false),
    review: jsonb("review").$type<{ score: number; notes: string[] }>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ jobIdx: index("thumbnail_images_job_idx").on(t.jobId) }),
);
