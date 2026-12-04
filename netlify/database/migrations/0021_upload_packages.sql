CREATE TABLE IF NOT EXISTS "package_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"package_id" uuid NOT NULL,
	"kind" varchar(20) NOT NULL,
	"data" text NOT NULL,
	"prompt" text,
	"at" real,
	"chosen" boolean DEFAULT false NOT NULL,
	"review" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "video_packages" (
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
);
--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "face_photos" jsonb;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "package_images" ADD CONSTRAINT "package_images_package_id_video_packages_id_fk" FOREIGN KEY ("package_id") REFERENCES "public"."video_packages"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "package_images_package_idx" ON "package_images" USING btree ("package_id","kind");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "video_packages_status_idx" ON "video_packages" USING btree ("status");