import { boolean, index, jsonb, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

/**
 * Things the automations did that aren't recorded anywhere else (what Hermes changed, site updates,
 * sync problems), for the Mission Control activity feed. Kept for 60 days.
 */
export const activityLog = pgTable(
  "activity_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    /** "hermes" | "deploy" | "video-sync" | "comment-bot" | "packages" | "admin" */
    source: varchar("source", { length: 40 }).notNull(),
    /** "info" | "warn" | "error" */
    level: varchar("level", { length: 10 }).notNull().default("info"),
    summary: text("summary").notNull(),
    meta: jsonb("meta"),
  },
  (t) => ({ atIdx: index("activity_log_at_idx").on(t.at) }),
);

/** The last time each automation ran and how it went (comment bot, video sync, Hermes, site updates). */
export const systemHeartbeats = pgTable("system_heartbeats", {
  name: varchar("name", { length: 40 }).primaryKey(),
  lastAt: timestamp("last_at", { withTimezone: true }).notNull().defaultNow(),
  ok: boolean("ok").notNull().default(true),
  /** One short line, e.g. "Replied to 2 comments" or the error. */
  note: text("note"),
  meta: jsonb("meta"),
});

/**
 * Mission Control items Kalyan chose to ignore or snooze. \`sig\` fingerprints what the item was about
 * (e.g. which comments failed): when something new happens the fingerprint changes and it shows again.
 */
export const missionIgnores = pgTable("mission_ignores", {
  id: varchar("id", { length: 160 }).primaryKey(),
  sig: text("sig").notNull(),
  /** Null = ignored for good. */
  until: timestamp("until", { withTimezone: true }),
  title: text("title"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
