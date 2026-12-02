import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import type { StoredValueGate } from "@yaos/agents";
import { getLatestAgentRun } from "@/lib/agent-status";
import { approveValueGateAction, runValueGateAction } from "@/lib/actions/gates";
import { AgentPendingPanel } from "@/components/agent-pending-panel";

export const dynamic = "force-dynamic";

const DECISION: Record<string, { label: string; cls: string }> = {
  APPROVE: { label: "Approve", cls: "bg-status-success/15 text-status-success" },
  IMPROVE: { label: "Improve", cls: "bg-status-warning/15 text-status-warning" },
  DECLINE: { label: "Decline", cls: "bg-status-danger/15 text-status-danger" },
};

const SCORE_LABELS: Record<string, string> = {
  problemClarity: "Problem clarity",
  practicalOutcome: "Practical outcome",
  proofStrength: "Proof / demo",
  takeaway: "Takeaway",
  differentiation: "Differentiation",
  trust: "Trust",
};

export default async function ValueGatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await ensureSchemaPatches();
  const [p] = await db.select().from(schema.projects).where(eq(schema.projects.id, id));
  const run = await getLatestAgentRun(id, "VIEWER_VALUE");
  const raw = (p?.valueGate ?? null) as StoredValueGate | null;
  const gate = raw && raw.ideaId === p?.selectedIdeaId ? raw : null;
  const working = run && (run.status === "QUEUED" || run.status === "RUNNING");
  const d = gate ? (DECISION[gate.decision] ?? DECISION.IMPROVE!) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Viewer Value Gate</h2>
          <p className="text-sm text-text-dim">
            Will the chosen idea genuinely help a viewer, and can you honestly deliver it?{" "}
            <Link href="/settings/rules?step=value#value" className="text-accent-cyan hover:underline">
              Rules for this step
            </Link>
          </p>
          {run?.providerUsed && <p className="mt-1 text-xs text-text-faint">Last run: {run.providerUsed}</p>}
        </div>
        {p?.selectedIdeaId ? (
          <form action={runValueGateAction}>
            <input type="hidden" name="projectId" value={id} />
            <button disabled={Boolean(working)} className="rounded-lg border border-border px-3.5 py-2 text-sm text-text-dim hover:text-text disabled:opacity-50">
              {working ? "Checking…" : gate ? "Run again" : "Run the gate"}
            </button>
          </form>
        ) : (
          <p className="text-sm text-status-warning">
            <Link href={`/projects/${id}/ideas`} className="underline">Pick an idea</Link> first.
          </p>
        )}
      </div>

      {(!gate || (run && run.status !== "COMPLETED")) && <AgentPendingPanel run={run} emptyLabel="Not checked yet. It runs by itself after you pick an idea (Autopilot), or click “Run the gate”." />}

      {gate && d && (
        <>
          <div className="panel p-5 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className={`rounded-md px-2.5 py-1 text-sm font-semibold ${d.cls}`}>{d.label}</span>
              <span className="text-2xl font-semibold tabular-nums">{Math.round(gate.score)}/100</span>
              {gate.approvedAt ? (
                <span className="text-sm text-status-success">✓ Approved {new Date(gate.approvedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</span>
              ) : (
                <form action={approveValueGateAction} className="ml-auto">
                  <input type="hidden" name="projectId" value={id} />
                  <button className="rounded-lg bg-accent-cyan text-bg font-medium text-sm px-4 py-2">
                    {gate.decision === "APPROVE" ? "Approve and continue" : "Go ahead anyway"}
                  </button>
                </form>
              )}
            </div>
            {gate.blockers.length > 0 && (
              <div className="rounded-lg bg-status-danger/10 p-3 text-sm">
                <p className="font-medium text-status-danger">Trust blockers</p>
                <ul className="list-disc pl-5">{gate.blockers.map((b, i) => <li key={i}>{b}</li>)}</ul>
              </div>
            )}
            {gate.topFixes.length > 0 && (
              <div className="text-sm">
                <p className="text-text-dim">Top fixes</p>
                <ol className="list-decimal pl-5 space-y-0.5">{gate.topFixes.map((f, i) => <li key={i}>{f}</li>)}</ol>
              </div>
            )}
            {gate.decision !== "APPROVE" && !gate.approvedAt && (
              <p className="text-xs text-text-dim">
                Options: apply the fixes and <b>Run again</b>, <Link href={`/projects/${id}/ideas`} className="underline">pick a different idea</Link>, or go ahead anyway.
              </p>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="panel p-5 space-y-2 text-sm">
              <h3 className="text-sm font-semibold text-text-dim uppercase tracking-wide">Brief</h3>
              {[
                ["Viewer", gate.viewer],
                ["Problem", gate.problem],
                ["Already knows", gate.alreadyKnows],
                ["Promise", gate.promise],
                ["Proof", gate.proof],
                ["Takeaway", gate.takeaway],
                ["Angle", gate.angle],
                ["Reason to come back", gate.returnReason],
                ["Resource", gate.resourcePlan],
                ["Main CTA", gate.mainCta],
                ["Risks", gate.risks],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <p key={k}>
                    <span className="text-text-dim">{k}: </span>
                    {v}
                  </p>
                ))}
            </div>
            <div className="panel p-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-text-dim uppercase tracking-wide">Scores</h3>
              {Object.entries(gate.scores).map(([k, v]) => (
                <div key={k} className="text-sm">
                  <div className="flex justify-between">
                    <span>{SCORE_LABELS[k] ?? k}</span>
                    <span className="tabular-nums text-text-dim">{Math.round(v)}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded bg-bg-raised">
                    <div className={`h-1.5 rounded ${v >= 75 ? "bg-status-success" : v >= 50 ? "bg-status-warning" : "bg-status-danger"}`} style={{ width: `${Math.min(100, Math.max(0, v))}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
