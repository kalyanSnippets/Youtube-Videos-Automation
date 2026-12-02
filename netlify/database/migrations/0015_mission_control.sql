CREATE TABLE IF NOT EXISTS "activity_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"source" varchar(40) NOT NULL,
	"level" varchar(10) DEFAULT 'info' NOT NULL,
	"summary" text NOT NULL,
	"meta" jsonb
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "system_heartbeats" (
	"name" varchar(40) PRIMARY KEY NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ok" boolean DEFAULT true NOT NULL,
	"note" text,
	"meta" jsonb
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activity_log_at_idx" ON "activity_log" USING btree ("at");