import { eq } from "drizzle-orm";
import { schema, type Database } from "@yaos/database";
import { loadStepRules } from "./step-rules";
import type { StoredValueGate } from "./runners/viewer-value";

/**
 * Autopilot (Settings → Step rules): after a step finishes, start the next one, and stop at Kalyan's
 * 3 gates: picking the idea, approving the script, approving the package. The Viewer Value Gate only
 * stops the run when its decision isn't APPROVE.
 */

type Step = "ideas" | "value" | "references" | "claims" | "methodology" | "script" | "production" | "assets" | "publish";

const NEEDS_METHODOLOGY = new Set(["experiment", "comparison", "case_study"]);

export interface Gate {
  title: string;
  path: string;
}

/** The next step to run by itself, or the gate to stop at. */
export async function nextAfter(db: Database, projectId: string, finished: Step): Promise<{ next?: Step; gate?: Gate }> {
  const { autopilot } = await loadStepRules(db);
  const [p] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId));
  if (!p) return {};
  const site = (process.env.SITE_URL ?? process.env.URL ?? "https://aiwithkalyan.com").replace(/\/$/, "");
  const link = (tab: string) => `${site}/projects/${projectId}/${tab}`;
  const title = p.title.slice(0, 80);

  switch (finished) {
    case "ideas":
      return { gate: { title: `💡 Idea & Research is ready: each creator's breakout video and 3 ideas from each. Pick one to continue.`, path: link("ideas") } };
    case "value": {
      const gate = p.valueGate as StoredValueGate | null;
      if (gate?.decision === "APPROVE" && autopilot) {
        await db
          .update(schema.projects)
          .set({ valueGate: { ...gate, approvedAt: new Date().toISOString() }, updatedAt: new Date() })
          .where(eq(schema.projects.id, projectId));
        return { next: "references" };
      }
      return { gate: { title: `🧭 Viewer Value Gate: ${gate?.decision ?? "done"} (${Math.round(gate?.score ?? 0)}/100) for “${title}”. Check it.`, path: link("value") } };
    }
    case "references":
      return autopilot ? { next: "claims" } : {};
    case "claims":
      return autopilot ? { next: NEEDS_METHODOLOGY.has(p.contentType) ? "methodology" : "script" } : {};
    case "methodology":
      return autopilot ? { next: "script" } : {};
    case "script":
      return { gate: { title: `📝 Your script for “${title}” is ready. Read it, change any part, then approve it.`, path: link("script") } };
    case "production":
      return autopilot ? { next: "assets" } : {};
    case "assets":
      return autopilot ? { next: "publish" } : {};
    case "publish":
      return { gate: { title: `🚀 The ready-to-post package for “${title}” is ready. Review and approve it.`, path: link("publish") } };
  }
}

/** Is Autopilot on? (Gate actions use this to start the next stretch.) */
export async function autopilotOn(db: Database): Promise<boolean> {
  return (await loadStepRules(db)).autopilot;
}

/**
 * Tell Kalyan a gate is waiting: Mission Control's activity feed always, and Telegram when the site has
 * TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID (the same bot Hermes uses).
 */
export async function announceGate(db: Database, gate: Gate): Promise<void> {
  await db
    .insert(schema.activityLog)
    .values({ source: "studio", summary: gate.title.slice(0, 500), level: "info", meta: { href: gate.path } })
    .catch(() => undefined);
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: `${gate.title}\n${gate.path}`, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(10_000),
  }).catch((e) => console.warn("[autopilot] telegram failed", (e as Error).message));
}
