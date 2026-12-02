ALTER TYPE "public"."agent_name" ADD VALUE IF NOT EXISTS 'VIEWER_VALUE' BEFORE 'COMPETITOR_ANALYST';--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "idea_report" jsonb;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "value_gate" jsonb;--> statement-breakpoint
ALTER TABLE "publish_packages" ADD COLUMN IF NOT EXISTS "approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "step_rules" jsonb;