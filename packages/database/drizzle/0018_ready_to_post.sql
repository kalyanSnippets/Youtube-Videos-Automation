ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "hashtags" jsonb DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "instagram_caption" text;--> statement-breakpoint
ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "comment_keyword" varchar(120);--> statement-breakpoint
ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "resource_name" varchar(200);--> statement-breakpoint
ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "resource_kind" varchar(20);--> statement-breakpoint
ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "resource_text" text;--> statement-breakpoint
ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "shorts_ideas" jsonb DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "checklist" jsonb DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "planned_post_id" uuid;