ALTER TABLE "drive_videos" ADD COLUMN IF NOT EXISTS "package_file_id" varchar(100);--> statement-breakpoint
ALTER TABLE "drive_videos" ADD COLUMN IF NOT EXISTS "package_file_name" varchar(300);--> statement-breakpoint
ALTER TABLE "drive_videos" ADD COLUMN IF NOT EXISTS "video_package_id" uuid;--> statement-breakpoint
ALTER TABLE "video_packages" ADD COLUMN IF NOT EXISTS "publish_mode" varchar(20);--> statement-breakpoint
ALTER TABLE "video_packages" ADD COLUMN IF NOT EXISTS "source_doc" text;--> statement-breakpoint
ALTER TABLE "video_packages" ADD COLUMN IF NOT EXISTS "drive_video_id" uuid;