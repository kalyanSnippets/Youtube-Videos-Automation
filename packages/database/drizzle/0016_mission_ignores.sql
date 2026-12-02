CREATE TABLE IF NOT EXISTS "mission_ignores" (
	"id" varchar(160) PRIMARY KEY NOT NULL,
	"sig" text NOT NULL,
	"until" timestamp with time zone,
	"title" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "comment_replies" ADD COLUMN IF NOT EXISTS "hidden" boolean DEFAULT false NOT NULL;