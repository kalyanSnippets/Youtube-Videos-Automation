import { lt, sql } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";

/**
 * Mission Control's memory of what the automations did. Never throws: logging must not break the
 * job that's being logged.
 */
export type EventSource = "hermes" | "deploy" | "video-sync" | "comment-bot" | "packages" | "admin" | "studio";

export async function recordEvent(source: EventSource, summary: string, opts: { level?: "info" | "warn" | "error"; meta?: unknown } = {}): Promise<void> {
  try {
    await ensureSchemaPatches();
    await db.insert(schema.activityLog).values({ source, summary: summary.slice(0, 500), level: opts.level ?? "info", meta: opts.meta ?? null });
  } catch (error) {
    console.error("[events] could not record", (error as Error).message);
  }
}

/** "This automation just ran" (and how it went), for the status lights. */
export async function heartbeat(name: string, ok: boolean, note?: string | null, meta?: unknown): Promise<void> {
  try {
    await ensureSchemaPatches();
    const values = { name, lastAt: new Date(), ok, note: note?.slice(0, 300) ?? null, meta: meta ?? null };
    await db.insert(schema.systemHeartbeats).values(values).onConflictDoUpdate({ target: schema.systemHeartbeats.name, set: values });
  } catch (error) {
    console.error("[events] heartbeat failed", (error as Error).message);
  }
}

/** Keep the log small: drop entries older than 60 days. */
export async function pruneEvents(): Promise<void> {
  await db
    .delete(schema.activityLog)
    .where(lt(schema.activityLog.at, sql`now() - interval '60 days'`))
    .catch(() => undefined);
}
