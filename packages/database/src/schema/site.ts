import { boolean, integer, jsonb, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

/**
 * Public resources site. Each resource is a prompt/template viewers can open at /r/<slug>,
 * and its keywords are what the comment bot listens for ("comment FABLE to get it").
 */
export const resources = pgTable("resources", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  title: varchar("title", { length: 200 }).notNull(),
  /** Upper-cased trigger words, e.g. ["FABLE", "FABLE5"]. Unique across resources (enforced by the app). */
  keywords: jsonb("keywords").$type<string[]>().notNull().default([]),
  /** One or two lines shown on the card and at the top of the page. */
  summary: text("summary"),
  /** The prompt / resource text itself. This is what gets copied and sent. */
  body: text("body").notNull(),
  /** Optional external link (a tool, a download, the video). */
  link: varchar("link", { length: 500 }),
  /** Optional YouTube video this resource belongs to. */
  videoUrl: varchar("video_url", { length: 500 }),
  /** Optional Instagram Reel/post this resource belongs to. */
  instagramUrl: varchar("instagram_url", { length: 500 }),
  /** "text" (a prompt, shown as-is) or "markdown" (a guide made by an upload package, shown formatted, with a PDF). */
  format: varchar("format", { length: 20 }).notNull().default("text"),
  /** Small label on top of a guide, e.g. "GITHUB GOLDMINE" or "SETUP GUIDE". */
  badge: varchar("badge", { length: 60 }),
  /** "Facts checked 3 Dec 2026 against …" under the title. */
  sourceNote: varchar("source_note", { length: 400 }),
  /** The upload package that made it (null for resources added by hand). */
  packageId: uuid("package_id"),
  published: boolean("published").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  views: integer("views").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Single-row table (id = 1) for the public site's branding and the bot's "about me" notes. */
export const siteSettings = pgTable("site_settings", {
  id: integer("id").primaryKey().default(1),
  siteName: varchar("site_name", { length: 120 }).notNull().default("AI with Kalyan"),
  tagline: varchar("tagline", { length: 300 }).notNull().default("Free AI prompts and templates from my videos. Copy, paste, create."),
  /** Notes the comment bot's AI uses to answer questions in your voice: gear, schedule, FAQs. Never shown publicly. */
  about: text("about").notNull().default(""),
  youtubeUrl: varchar("youtube_url", { length: 300 }),
  instagramUrl: varchar("instagram_url", { length: 300 }),
  newsletterEnabled: boolean("newsletter_enabled").notNull().default(true),
  /** Uploaded logo as a data: URL (small image). Null = use the YouTube profile picture. */
  logoData: text("logo_data"),
  /** Comment bot reply wording (see packages/comment-bot ReplyTemplates). Null = built-in defaults. */
  botTemplates: jsonb("bot_templates").$type<Record<string, unknown>>(),
  /** Settings → AI models: which provider/model each kind of task uses (research, writing, coding, quick). */
  aiRoutes: jsonb("ai_routes"),
  /** Settings → Step rules: channel rules, per-step rules and the autopilot switch (0019). */
  stepRules: jsonb("step_rules"),
  /** Upload Packages: 3-5 photos of Kalyan's face (small data: URLs) the thumbnail maker works from (0021). */
  facePhotos: jsonb("face_photos").$type<string[]>(),
  /** The face photos with the background removed (made in the browser). key = faceKey(photo). */
  faceCutouts: jsonb("face_cutouts").$type<{ key: string; data: string }[]>(),
  /** Google Drive folder ("anyone with the link") checked every 12 hours for finished videos and their guides. */
  driveFolderId: varchar("drive_folder_id", { length: 200 }),
  driveCheckedAt: timestamp("drive_checked_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  /** Resource slug (or "home") where they signed up. */
  source: varchar("source", { length: 120 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
