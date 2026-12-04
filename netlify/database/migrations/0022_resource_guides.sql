ALTER TABLE "resources" ADD COLUMN IF NOT EXISTS "format" varchar(20) DEFAULT 'text' NOT NULL;--> statement-breakpoint
ALTER TABLE "resources" ADD COLUMN IF NOT EXISTS "badge" varchar(60);--> statement-breakpoint
ALTER TABLE "resources" ADD COLUMN IF NOT EXISTS "source_note" varchar(400);--> statement-breakpoint
ALTER TABLE "resources" ADD COLUMN IF NOT EXISTS "package_id" uuid;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "face_cutouts" jsonb;