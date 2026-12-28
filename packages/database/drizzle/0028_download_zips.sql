ALTER TABLE "drive_videos" ADD COLUMN IF NOT EXISTS "zip_file_id" varchar(100);--> statement-breakpoint
ALTER TABLE "drive_videos" ADD COLUMN IF NOT EXISTS "zip_name" varchar(300);--> statement-breakpoint
ALTER TABLE "drive_videos" ADD COLUMN IF NOT EXISTS "zip_size" integer;--> statement-breakpoint
ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "zip_name" varchar(300);--> statement-breakpoint
ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "zip_size" integer;