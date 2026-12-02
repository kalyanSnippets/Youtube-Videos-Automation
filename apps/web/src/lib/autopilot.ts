import { db } from "@yaos/database";
import { autopilotOn } from "@yaos/agents";
import { startAgentStep } from "@/lib/agent-jobs";

/**
 * Kalyan passed a gate (picked the idea, approved the value gate or the script). With Autopilot on,
 * start the next stretch of steps in the background.
 */
export async function afterGate(projectId: string, gate: "idea" | "value" | "script"): Promise<boolean> {
  if (!(await autopilotOn(db).catch(() => false))) return false;
  const next = gate === "idea" ? "value" : gate === "value" ? "references" : "production";
  await startAgentStep(projectId, next);
  return true;
}
