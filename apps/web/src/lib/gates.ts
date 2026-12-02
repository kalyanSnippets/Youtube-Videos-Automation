import { eq } from "drizzle-orm";
import { db, schema } from "@yaos/database";
import { logActivity, type StoredValueGate } from "@yaos/agents";
import { afterGate } from "@/lib/autopilot";
import { recordEvent } from "@/lib/events";

/** Approve the Viewer Value Gate (Kalyan's call, whatever it scored); Autopilot then carries on. */
export async function approveValueGateCore(projectId: string, by = "Kalyan"): Promise<{ next: string }> {
  const [p] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId));
  if (!p) throw new Error("Project not found");
  const gate = p.valueGate as StoredValueGate | null;
  if (!gate) throw new Error("The Viewer Value Gate hasn't run yet.");
  await db
    .update(schema.projects)
    .set({ valueGate: { ...gate, approvedAt: new Date().toISOString() }, updatedAt: new Date() })
    .where(eq(schema.projects.id, projectId));
  await logActivity(db, projectId, "USER", "VIEWER_VALUE_APPROVED", `${by} approved the Viewer Value Gate (${gate.decision}, ${Math.round(gate.score)}/100).`);
  const auto = await afterGate(projectId, "value");
  return { next: auto ? "Autopilot: references, fact check and the script run now." : "Run References next." };
}

/** The last gate: the ready-to-post package is approved. */
export async function approvePackageCore(projectId: string): Promise<void> {
  const [pkg] = await db.select().from(schema.publishPackages).where(eq(schema.publishPackages.projectId, projectId));
  if (!pkg) throw new Error("No ready-to-post package yet.");
  await db.update(schema.publishPackages).set({ approvedAt: new Date(), updatedAt: new Date() }).where(eq(schema.publishPackages.id, pkg.id));
  const [p] = await db.select({ title: schema.projects.title }).from(schema.projects).where(eq(schema.projects.id, projectId));
  await logActivity(db, projectId, "USER", "PACKAGE_APPROVED", "Ready-to-post package approved.");
  await recordEvent("admin", `Approved the ready-to-post package for “${(p?.title ?? "").slice(0, 80)}”`);
}
