import { bigint, boolean, date, integer, pgTable, real, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";

/**
 * One row per video on the creator's YouTube channel or Instagram account. Rows are created and
 * refreshed by the hourly sync (apps/web/src/lib/video-sync.ts). The creator adds the keyword and
 * prompt on the Videos page; the platform never overwrites those.
 */
export const videos = pgTable(
  "videos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** "YOUTUBE" | "INSTAGRAM" */
    platform: varchar("platform", { length: 20 }).notNull(),
    /** YouTube video id, or Instagram media id. */
    externalId: varchar("external_id", { length: 200 }).notNull(),
    slug: varchar("slug", { length: 160 }).notNull().unique(),
    title: varchar("title", { length: 300 }).notNull(),
    /** YouTube description, or Instagram caption. */
    description: text("description"),
    /** Where viewers go to watch: youtu.be link or Instagram permalink. */
    watchUrl: varchar("watch_url", { length: 500 }).notNull(),
    thumbnailUrl: varchar("thumbnail_url", { length: 1000 }),
    /** YouTube: "LONG" | "SHORT". Instagram: "REEL" | "POST". Null until the sync classifies it. */
    format: varchar("format", { length: 20 }),
    durationSeconds: integer("duration_seconds"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** Upper-cased trigger word, e.g. "EDIT". Unique across videos and resources (enforced by the app). */
    keyword: varchar("keyword", { length: 100 }),
    /**
     * Who gets the resource: null = only comments with the keyword; "all" = every comment on this
     * video; "emoji" = comments that are only emojis. The keyword still works in every mode.
     */
    sendTo: varchar("send_to", { length: 20 }),
    /** Friendly name for the prompt, used in the bot's messages and on the page ("Fable 5.2 starter prompts"). Falls back to the video title. */
    resourceTitle: varchar("resource_title", { length: 200 }),
    /** Optional extra link shown with the prompt (a tool, a download). */
    extraLink: varchar("extra_link", { length: 500 }),
    /** Prompt text converted from the uploaded doc/file. Null means "Prompt coming soon". */
    prompt: text("prompt"),
    /** "google-doc" | "docx" | "pdf" | "text" */
    promptSource: varchar("prompt_source", { length: 40 }),
    promptFilename: varchar("prompt_filename", { length: 300 }),
    /**
     * The original uploaded document (Word, PDF, ...), sent to viewers as a download instead of
     * pasted text. The bytes live in video_attachments so listing videos stays light.
     */
    attachmentName: varchar("attachment_name", { length: 300 }),
    /** "prompt" or "resource" (a guide, file, template...). Null = decide automatically. */
    contentKind: varchar("content_kind", { length: 20 }),
    attachmentType: varchar("attachment_type", { length: 150 }),
    attachmentSize: integer("attachment_size"),
    /**
     * The full ZIP viewers can download (up to 100 MB), on top of the guide. The file lives on the
     * VPS disk (MEDIA_DIR/downloads/videos/<id>.zip), not in the database.
     */
    zipName: varchar("zip_name", { length: 300 }),
    zipSize: integer("zip_size"),
    /** YouTube Analytics, lifetime totals (refreshed every few hours). Null until the first analytics sync. */
    views: integer("views"),
    watchMinutes: integer("watch_minutes"),
    avgViewPercent: real("avg_view_percent"),
    subscribersGained: integer("subscribers_gained"),
    likes: integer("likes"),
    commentsCount: integer("comments_count"),
    statsUpdatedAt: timestamp("stats_updated_at", { withTimezone: true }),
    /** Visits to this video's page on the public site (/v/<slug>). */
    pageViews: integer("page_views").notNull().default(0),
    /** Hidden videos are kept in admin but not shown publicly or used by the bot. */
    hidden: boolean("hidden").notNull().default(false),
    /** The comment bot replies on this video only while this is on. New videos start off. */
    botEnabled: boolean("bot_enabled").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    platformExternal: uniqueIndex("videos_platform_external_idx").on(t.platform, t.externalId),
  }),
);

/** One row per platform per day: subscriber/follower counts, so growth can be shown over time. */
export const channelStats = pgTable(
  "channel_stats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** "YOUTUBE" | "INSTAGRAM" */
    platform: varchar("platform", { length: 20 }).notNull(),
    day: date("day").notNull(),
    /** YouTube subscribers, or Instagram followers. */
    followers: integer("followers"),
    /** Videos on the channel, or posts on the account. */
    posts: integer("posts"),
    /** YouTube total views (Instagram doesn't report this). */
    views: bigint("views", { mode: "number" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ platformDay: uniqueIndex("channel_stats_platform_day_idx").on(t.platform, t.day) }),
);

/** Channel totals per day from YouTube Analytics (last 28+ days), for the Analytics page charts. */
export const channelDaily = pgTable(
  "channel_daily",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    platform: varchar("platform", { length: 20 }).notNull(),
    day: date("day").notNull(),
    views: integer("views"),
    watchMinutes: integer("watch_minutes"),
    subscribersGained: integer("subscribers_gained"),
    subscribersLost: integer("subscribers_lost"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ platformDay: uniqueIndex("channel_daily_platform_day_idx").on(t.platform, t.day) }),
);

/** The bytes of a video's uploaded document (base64), one row per video. */
export const videoAttachments = pgTable("video_attachments", {
  videoId: uuid("video_id")
    .primaryKey()
    .references(() => videos.id, { onDelete: "cascade" }),
  data: text("data").notNull(),
  /** Word documents converted to formatted HTML for the video page (made on first view). */
  html: text("html"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * One video from an imported upload package: what the comment bot should send for it. The hourly
 * sync matches it to the real video by title once it's posted, fills that video's keyword and
 * prompt, and switches its bot on.
 */
export const plannedPosts = pgTable("planned_posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Section heading in the package, e.g. "Reel 4: GPT-6.1 Terra". */
  label: varchar("label", { length: 300 }).notNull(),
  youtubeTitle: varchar("youtube_title", { length: 300 }),
  instagramCaption: text("instagram_caption"),
  /** Comma-separated, upper-cased. */
  keywords: varchar("keywords", { length: 300 }).notNull(),
  promptName: varchar("prompt_name", { length: 200 }),
  prompt: text("prompt").notNull(),
  extraLink: varchar("extra_link", { length: 500 }),
  /**
   * The file viewers download (Word, PDF, text, Markdown), attached on the Upload packages page.
   * Copied onto the video as its download once the video shows up. Base64 in attachmentData.
   */
  attachmentName: varchar("attachment_name", { length: 300 }),
  attachmentType: varchar("attachment_type", { length: 150 }),
  attachmentSize: integer("attachment_size"),
  attachmentData: text("attachment_data"),
  /** Videos this was applied to (ids in the videos table). */
  matchedVideoIds: text("matched_video_ids").array().notNull().default([]),
  /** Last thing worth telling the creator, e.g. "already had its own prompt". */
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Finished videos found in Kalyan's Google Drive folder, each with its setup guide (matched by file
 * name: R34_Rattle_v2.mp4 + R34_Rattle_setup_guide.pdf). New ones wait for his OK, then appear in
 * the public Video library (/library). The video plays from Drive; the guide is kept here.
 */
export const driveVideos = pgTable("drive_videos", {
  id: uuid("id").primaryKey().defaultRandom(),
  driveFileId: varchar("drive_file_id", { length: 100 }).notNull().unique(),
  fileName: varchar("file_name", { length: 300 }).notNull(),
  /** The shared part of the video and guide names, e.g. "R34_Rattle". */
  matchKey: varchar("match_key", { length: 300 }).notNull(),
  slug: varchar("slug", { length: 160 }).notNull().unique(),
  title: varchar("title", { length: 300 }).notNull(),
  summary: text("summary"),
  guideFileId: varchar("guide_file_id", { length: 100 }),
  guideName: varchar("guide_name", { length: 300 }),
  guideType: varchar("guide_type", { length: 150 }),
  /** The guide file (base64), so it downloads from the site even if Drive changes. */
  guideData: text("guide_data"),
  /** The reel's ZIP in its Drive folder, copied to the VPS disk (MEDIA_DIR/downloads/drive/<id>.zip). */
  zipFileId: varchar("zip_file_id", { length: 100 }),
  zipName: varchar("zip_name", { length: 300 }),
  zipSize: integer("zip_size"),
  /** Tall (Reel/Short) or wide, from Drive's thumbnail; decides the player's shape. */
  portrait: boolean("portrait").notNull().default(true),
  /** The upload package doc in the video's folder (a Google Doc, or a .md / .txt / .docx file). */
  packageFileId: varchar("package_file_id", { length: 100 }),
  packageFileName: varchar("package_file_name", { length: 300 }),
  /** The Upload Package made from it (video_packages). */
  videoPackageId: uuid("video_package_id"),
  /** "new" (waiting for OK), "approved" (on the site) or "hidden". */
  status: varchar("status", { length: 20 }).notNull().default("new"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
