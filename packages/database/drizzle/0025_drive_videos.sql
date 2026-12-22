CREATE TABLE IF NOT EXISTS "drive_videos" (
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
);
--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "drive_folder_id" varchar(200);--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "drive_checked_at" timestamp with time zone;