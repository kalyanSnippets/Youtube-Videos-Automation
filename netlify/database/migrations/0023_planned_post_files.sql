ALTER TABLE "planned_posts" ADD COLUMN IF NOT EXISTS "attachment_name" varchar(300);--> statement-breakpoint
ALTER TABLE "planned_posts" ADD COLUMN IF NOT EXISTS "attachment_type" varchar(150);--> statement-breakpoint
ALTER TABLE "planned_posts" ADD COLUMN IF NOT EXISTS "attachment_size" integer;--> statement-breakpoint
ALTER TABLE "planned_posts" ADD COLUMN IF NOT EXISTS "attachment_data" text;