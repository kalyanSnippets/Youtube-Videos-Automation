CREATE TABLE IF NOT EXISTS "thumbnail_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"kind" varchar(20) NOT NULL,
	"data" text NOT NULL,
	"prompt" text,
	"chosen" boolean DEFAULT false NOT NULL,
	"review" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "thumbnail_jobs" (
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
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "thumbnail_images" ADD CONSTRAINT "thumbnail_images_job_id_thumbnail_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."thumbnail_jobs"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "thumbnail_images_job_idx" ON "thumbnail_images" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "thumbnail_jobs_status_idx" ON "thumbnail_jobs" USING btree ("status");