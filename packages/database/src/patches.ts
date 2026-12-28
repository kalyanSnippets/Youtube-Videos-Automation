import { pool } from "./client";

/**
 * Small additive schema changes the app applies to itself on first use, so a deploy never breaks
 * the live site while waiting for someone to run the SQL by hand. Every statement is idempotent
 * (IF NOT EXISTS), and the migration is recorded for Drizzle so `pnpm db:migrate` skips it later.
 * Runs once per server instance.
 */
const PATCHES = [
  `ALTER TABLE "resources" ADD COLUMN IF NOT EXISTS "instagram_url" varchar(500)`,
  `ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "bot_templates" jsonb`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "resource_title" varchar(200)`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "extra_link" varchar(500)`,
  // 0009: YouTube Analytics
  `CREATE TABLE IF NOT EXISTS "channel_daily" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"platform" varchar(20) NOT NULL,
	"day" date NOT NULL,
	"views" integer,
	"watch_minutes" integer,
	"subscribers_gained" integer,
	"subscribers_lost" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
)`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "views" integer`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "watch_minutes" integer`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "avg_view_percent" real`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "subscribers_gained" integer`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "likes" integer`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "comments_count" integer`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "stats_updated_at" timestamp with time zone`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "page_views" integer DEFAULT 0 NOT NULL`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "channel_daily_platform_day_idx" ON "channel_daily" USING btree ("platform","day")`,
  // 0010: site logo
  `ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "logo_data" text`,
  // 0011: per-video comment bot switch (existing keyword videos are switched on once)
  `DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'videos' AND column_name = 'bot_enabled') THEN
    ALTER TABLE "videos" ADD COLUMN "bot_enabled" boolean DEFAULT false NOT NULL;
    -- Once, when the switch is added: videos that already had a keyword keep replying.
    UPDATE "videos" SET "bot_enabled" = true WHERE "keyword" IS NOT NULL AND btrim("keyword") <> '';
  END IF;
END $$;`,
  // 0012: uploaded documents sent as downloads
  `CREATE TABLE IF NOT EXISTS "video_attachments" (
	"video_id" uuid PRIMARY KEY NOT NULL,
	"data" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
)`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "attachment_name" varchar(300)`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "attachment_type" varchar(150)`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "attachment_size" integer`,
  `DO $$ BEGIN
 ALTER TABLE "video_attachments" ADD CONSTRAINT "video_attachments_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$`,
  // 0013: upload packages waiting for their videos
  `CREATE TABLE IF NOT EXISTS "planned_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"label" varchar(300) NOT NULL,
	"youtube_title" varchar(300),
	"instagram_caption" text,
	"keywords" varchar(300) NOT NULL,
	"prompt_name" varchar(200),
	"prompt" text NOT NULL,
	"extra_link" varchar(500),
	"matched_video_ids" text[] DEFAULT '{}' NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
)`,
  // 0014: prompt vs resource wording, formatted Word documents
  `ALTER TABLE "video_attachments" ADD COLUMN IF NOT EXISTS "html" text`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "content_kind" varchar(20)`,
  // 0015: Mission Control activity log and automation heartbeats
  `CREATE TABLE IF NOT EXISTS "activity_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"source" varchar(40) NOT NULL,
	"level" varchar(10) DEFAULT 'info' NOT NULL,
	"summary" text NOT NULL,
	"meta" jsonb
)`,
  `CREATE TABLE IF NOT EXISTS "system_heartbeats" (
	"name" varchar(40) PRIMARY KEY NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ok" boolean DEFAULT true NOT NULL,
	"note" text,
	"meta" jsonb
)`,
  `CREATE INDEX IF NOT EXISTS "activity_log_at_idx" ON "activity_log" USING btree ("at")`,
  // 0016: Mission Control ignores, hidden comment-log entries
  `CREATE TABLE IF NOT EXISTS "mission_ignores" (
	"id" varchar(160) PRIMARY KEY NOT NULL,
	"sig" text NOT NULL,
	"until" timestamp with time zone,
	"title" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
)`,
  `ALTER TABLE "comment_replies" ADD COLUMN IF NOT EXISTS "hidden" boolean DEFAULT false NOT NULL`,
  // 0017: AI model routing table
  `ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "ai_routes" jsonb`,
  // 0018: ready-to-post package extras
  `ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "hashtags" jsonb DEFAULT '[]'::jsonb`,
  `ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "instagram_caption" text`,
  `ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "comment_keyword" varchar(120)`,
  `ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "resource_name" varchar(200)`,
  `ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "resource_kind" varchar(20)`,
  `ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "resource_text" text`,
  `ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "shorts_ideas" jsonb DEFAULT '[]'::jsonb`,
  `ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "checklist" jsonb DEFAULT '[]'::jsonb`,
  `ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "planned_post_id" uuid`,
  // 0019: step rules, Idea Lab report, Viewer Value Gate, package approval
  `ALTER TYPE "public"."agent_name" ADD VALUE IF NOT EXISTS 'VIEWER_VALUE' BEFORE 'COMPETITOR_ANALYST'`,
  `ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "idea_report" jsonb`,
  `ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "value_gate" jsonb`,
  `ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "approved_at" timestamp with time zone`,
  `ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "step_rules" jsonb`,
  // 0020: Step 2 · Script (the request, the reference study and the script's parts)
  `ALTER TABLE "scripts" ADD COLUMN IF NOT EXISTS "plan" jsonb`,
  // 0021: Upload Packages (video → full YouTube + Instagram package, reviewed, approve to publish)
  `CREATE TABLE IF NOT EXISTS "package_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"package_id" uuid NOT NULL,
	"kind" varchar(20) NOT NULL,
	"data" text NOT NULL,
	"prompt" text,
	"at" real,
	"chosen" boolean DEFAULT false NOT NULL,
	"review" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS "video_packages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(300) NOT NULL,
	"status" varchar(30) DEFAULT 'waiting_file' NOT NULL,
	"source" varchar(10) DEFAULT 'upload' NOT NULL,
	"source_url" varchar(1000),
	"file_name" varchar(300),
	"file_path" varchar(500),
	"size_bytes" bigint,
	"received_bytes" bigint DEFAULT 0 NOT NULL,
	"duration_sec" real,
	"width" integer,
	"height" integer,
	"format" varchar(10),
	"notes" text,
	"platforms" jsonb DEFAULT '["youtube","instagram"]'::jsonb NOT NULL,
	"transcript" jsonb,
	"analysis" jsonb,
	"content" jsonb,
	"reviews" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"log" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error" text,
	"locked_until" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL,
	"youtube_video_id" varchar(40),
	"youtube_privacy" varchar(20),
	"instagram_media_id" varchar(60),
	"instagram_permalink" varchar(300),
	"publish_at" timestamp with time zone,
	"planned_post_id" uuid,
	"approved_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
)`,
  `ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "face_photos" jsonb`,
  `DO $$ BEGIN
 ALTER TABLE "package_images" ADD CONSTRAINT "package_images_package_id_video_packages_id_fk" FOREIGN KEY ("package_id") REFERENCES "public"."video_packages"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$`,
  `CREATE INDEX IF NOT EXISTS "package_images_package_idx" ON "package_images" USING btree ("package_id","kind")`,
  `CREATE INDEX IF NOT EXISTS "video_packages_status_idx" ON "video_packages" USING btree ("status")`,
  // Tables added by these patches after the first setup: keep them closed to Supabase's Data API
  // like the rest (the app connects as the table owner, which RLS doesn't restrict).
  `DO $$ DECLARE t record; BEGIN
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity LOOP
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    END LOOP;
  END $$`,
  // 0022: resource guides (formatted pages + PDF) from upload packages, and face cut-outs
  `ALTER TABLE "resources" ADD COLUMN IF NOT EXISTS "format" varchar(20) DEFAULT 'text' NOT NULL`,
  `ALTER TABLE "resources" ADD COLUMN IF NOT EXISTS "badge" varchar(60)`,
  `ALTER TABLE "resources" ADD COLUMN IF NOT EXISTS "source_note" varchar(400)`,
  `ALTER TABLE "resources" ADD COLUMN IF NOT EXISTS "package_id" uuid`,
  `ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "face_cutouts" jsonb`,
  // 0023: the file viewers download, attached to an upload package entry
  `ALTER TABLE "planned_posts" ADD COLUMN IF NOT EXISTS "attachment_name" varchar(300)`,
  `ALTER TABLE "planned_posts" ADD COLUMN IF NOT EXISTS "attachment_type" varchar(150)`,
  `ALTER TABLE "planned_posts" ADD COLUMN IF NOT EXISTS "attachment_size" integer`,
  `ALTER TABLE "planned_posts" ADD COLUMN IF NOT EXISTS "attachment_data" text`,
  // 0024: send the resource to every comment, or to emoji-only comments
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "send_to" varchar(20)`,
  // 0025: finished videos and their guides from the Google Drive folder
  `CREATE TABLE IF NOT EXISTS "drive_videos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"drive_file_id" varchar(100) NOT NULL,
	"file_name" varchar(300) NOT NULL,
	"match_key" varchar(300) NOT NULL,
	"slug" varchar(160) NOT NULL,
	"title" varchar(300) NOT NULL,
	"summary" text,
	"guide_file_id" varchar(100),
	"guide_name" varchar(300),
	"guide_type" varchar(150),
	"guide_data" text,
	"portrait" boolean DEFAULT true NOT NULL,
	"status" varchar(20) DEFAULT 'new' NOT NULL,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "drive_videos_drive_file_id_unique" UNIQUE("drive_file_id"),
	CONSTRAINT "drive_videos_slug_unique" UNIQUE("slug")
)`,
  `ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "drive_folder_id" varchar(200)`,
  `ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "drive_checked_at" timestamp with time zone`,
  // 0026: upload packages from the Drive folder (YouTube drafts, Instagram later)
  `ALTER TABLE "drive_videos" ADD COLUMN IF NOT EXISTS "package_file_id" varchar(100)`,
  `ALTER TABLE "drive_videos" ADD COLUMN IF NOT EXISTS "package_file_name" varchar(300)`,
  `ALTER TABLE "drive_videos" ADD COLUMN IF NOT EXISTS "video_package_id" uuid`,
  `ALTER TABLE "video_packages" ADD COLUMN IF NOT EXISTS "publish_mode" varchar(20)`,
  `ALTER TABLE "video_packages" ADD COLUMN IF NOT EXISTS "source_doc" text`,
  `ALTER TABLE "video_packages" ADD COLUMN IF NOT EXISTS "drive_video_id" uuid`,
  // 0027: Thumbnail Studio (any YouTube link → 3 thumbnail concepts)
  `CREATE TABLE IF NOT EXISTS "thumbnail_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"kind" varchar(20) NOT NULL,
	"data" text NOT NULL,
	"prompt" text,
	"chosen" boolean DEFAULT false NOT NULL,
	"review" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);`,
  `CREATE TABLE IF NOT EXISTS "thumbnail_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"youtube_id" varchar(20) NOT NULL,
	"title" varchar(300) DEFAULT '' NOT NULL,
	"description" text,
	"notes" text,
	"status" varchar(20) DEFAULT 'queued' NOT NULL,
	"video" jsonb,
	"transcript" jsonb,
	"analysis" jsonb,
	"feedback" text,
	"error" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"log" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"applied_image_id" uuid,
	"applied_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);`,
  `DO $$ BEGIN
 ALTER TABLE "thumbnail_images" ADD CONSTRAINT "thumbnail_images_job_id_thumbnail_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."thumbnail_jobs"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;`,
  `CREATE INDEX IF NOT EXISTS "thumbnail_images_job_idx" ON "thumbnail_images" USING btree ("job_id");`,
  `CREATE INDEX IF NOT EXISTS "thumbnail_jobs_status_idx" ON "thumbnail_jobs" USING btree ("status");`,
  // 0028: full ZIP downloads for posts and Drive reels (files on the VPS disk)
  `ALTER TABLE "drive_videos" ADD COLUMN IF NOT EXISTS "zip_file_id" varchar(100)`,
  `ALTER TABLE "drive_videos" ADD COLUMN IF NOT EXISTS "zip_name" varchar(300)`,
  `ALTER TABLE "drive_videos" ADD COLUMN IF NOT EXISTS "zip_size" integer`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "zip_name" varchar(300)`,
  `ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "zip_size" integer`,
];
// Newest first. A new patch MUST come with its migration added at the top: the fast path in
// ensureSchemaPatches skips every patch once the newest hash is recorded.
const MIGRATIONS = [
  { hash: "4fa1ac96551afdd9a7736d5a5c20a203f8b82a5794e8cf49b513f6d87d77fc2a", createdAt: 1798437750794 },
  { hash: "62719ab46a047d4cef5f6cac4a9ee4eaae15e7e92aaa67c03a36a8d5d5a22c30", createdAt: 1797943915375 },
  { hash: "755c328f515c23fcd64581c09029d989b51cc9cbfbb7b528f1449cba740e5461", createdAt: 1797939458344 },
  { hash: "7504351e61f65eaa071070e715bfdc9d7a43bc5a61bb2295c626a26451f8c3e3", createdAt: 1797935723335 },
  { hash: "d779063da55f9f07160f262f3c34f5427b16b34035593726410077dd112d0cb5", createdAt: 1797664478044 },
  { hash: "bd1ff44bba2f60a199e5f04c61ca028f7f0edd564ea02200252917c7e1e3bad2", createdAt: 1796799484236 },
  { hash: "9b72cd85cfd7f597bd9e74e1dfe3ece0f318668f7a66084ed968803b275a26e1", createdAt: 1796356820379 },
  { hash: "265364a9ea469b92e8a90fe6df61d81986c809331c61f8b10aac329adeefbc57", createdAt: 1796348996657 },
  { hash: "98a5ec662cf3e2bc152bfd7d7d5e7eb584776c2632816057abd25ba9b0709be7", createdAt: 1796272044677 },
  { hash: "995cfc64ac4bdcc671ba81f588925c556e1cbb90698e41cc0eddadd708c8a701", createdAt: 1796191811157 },
  { hash: "0be817f6a8163f327ee8f06f541919f74f577431bad9e71d9beccddbe1fc2d3d", createdAt: 1796190316735 },
  { hash: "c85060873c24e2aa49fbca50201798c12c3a31e193128febd92cd9ef48682e27", createdAt: 1796188843949 },
  { hash: "5632fe88121c9cad64b1b118e7707d51890e11175add19c02ab54bc8a469054f", createdAt: 1796187120719 },
  { hash: "e1adb5f33fc974bd202f8ea1bc2f499e9353e4a96c2cc79da40a0194292225a1", createdAt: 1796182470633 },
  { hash: "4ec800fa75073f36af6829d50000d8177e86aa3df0017cde5e6ff2dc2255437b", createdAt: 1795830460478 },
  { hash: "6de8ac25eb3910549521420f33f81d7421d557db16c07d643306d8117054bbdf", createdAt: 1795667530871 },
  { hash: "f9b08cd7a8044a022e8ca1546d79bdfc67c06a63477206c46b351e7ff57b1a82", createdAt: 1795287698555 },
  { hash: "26288163fe3d474693ec16dca26ce105a59025a09674602ace5c6a9131d9774a", createdAt: 1795280043342 },
  { hash: "595e0bb7af0fc1261cb0558e80bd6e17f0786621a6d3902a139f59e3d1024771", createdAt: 1795134560534 },
  { hash: "810a7078ba04471780ad6cdda2995e060aefe2f21d9171aab603a72a286f4837", createdAt: 1795133040078 },
  { hash: "51f3dea35b6e9a5853b7abca7885ae7122c0b8913fef087806107be12c7aa85b", createdAt: 1795057961922 },
  { hash: "e21c0cbd32b31e4c0afde5e80482000c47fa270c80f86aad7d7a17418ee7ea85", createdAt: 1795060954864 },
];

let applied: Promise<void> | null = null;

export function ensureSchemaPatches(): Promise<void> {
  applied ??= (async () => {
    // Fast path: the newest migration is already recorded, so every patch above has run before.
    // One quick query instead of ~25 (each a round trip to the database) on every cold start.
    const newest = MIGRATIONS[0]!;
    const done = await pool
      .query(`SELECT 1 FROM "drizzle"."__drizzle_migrations" WHERE hash = $1 LIMIT 1`, [newest.hash])
      .then((r) => (r.rowCount ?? 0) > 0)
      .catch(() => false);
    if (done) return;
    // All statements in one round trip (simple query protocol runs them in order).
    await pool.query(PATCHES.map((sql) => `${sql};`).join("\n"));
    for (const m of MIGRATIONS) {
      await pool
        .query(
          `INSERT INTO "drizzle"."__drizzle_migrations" (hash, created_at)
           SELECT $1, $2 WHERE NOT EXISTS (SELECT 1 FROM "drizzle"."__drizzle_migrations" WHERE hash = $1)`,
          [m.hash, m.createdAt],
        )
        .catch(() => undefined); // no Drizzle bookkeeping table (e.g. a fresh local db): nothing to record
    }
  })().catch((error) => {
    applied = null; // try again on the next request
    console.error("[db] schema patch failed", error);
  });
  return applied;
}
