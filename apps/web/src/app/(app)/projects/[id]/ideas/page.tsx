import Link from "next/link";
import { eq, asc, desc } from "drizzle-orm";
import type { StoredIdeaReport } from "@yaos/agents";
import { db, schema } from "@yaos/database";
import { rerunIdeaResearch, selectIdeaAction } from "@/lib/actions/ideas";
import { getLatestAgentRun } from "@/lib/agent-status";
import { AgentPendingPanel } from "@/components/agent-pending-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PresentationModeBadge } from "@/components/ui/stage-chip";
import { ConfirmForm } from "@/components/confirm-form";
import { deleteIdeaAction } from "@/lib/actions/manage";

// The re-run trigger fires the agent in the background via after() rather than blocking on it -
// this extends how long that background work may keep running.
export const maxDuration = 300;

export default async function IdeasPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [ideas, latestRun, [project]] = await Promise.all([
    db.select().from(schema.videoIdeas).where(eq(schema.videoIdeas.projectId, id)).orderBy(asc(schema.videoIdeas.rank), desc(schema.videoIdeas.overallScore)),
    getLatestAgentRun(id, "IDEA_RESEARCH"),
    db.select({ ideaReport: schema.projects.ideaReport }).from(schema.projects).where(eq(schema.projects.id, id)),
  ]);
  const report = (project?.ideaReport ?? null) as StoredIdeaReport | null;

  async function rerun() {
    "use server";
    await rerunIdeaResearch(id);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">Idea Lab</h2>
          <p className="text-sm text-text-dim">
            Verdict, competitor watch and 10 ranked ideas. Pick one to move on.{" "}
            <Link href="/settings/rules?step=ideas#ideas" className="text-accent-cyan hover:underline">
              Rules for this step
            </Link>
          </p>
          {latestRun?.providerUsed && <p className="mt-1 text-xs text-text-faint">Last run: {latestRun.providerUsed}</p>}
        </div>
        <form action={rerun}>
          <Button type="submit" variant="secondary">
            Re-run Idea Research
          </Button>
        </form>
      </div>

      {(ideas.length === 0 || (latestRun && latestRun.status !== "COMPLETED")) && <AgentPendingPanel run={latestRun} emptyLabel="No ideas generated yet." />}
      {report && ideas.length > 0 && <IdeaReport report={report} />}
      {ideas.length > 0 && (
        <>
          <h3 className="pt-2 text-sm font-semibold text-text-dim uppercase tracking-wide">Ranked ideas</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ideas.map((idea, i) => (
              <IdeaCard key={idea.id} idea={idea} projectId={id} position={i + 1} recommended={Boolean(report) && i === 0} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const VERDICT: Record<string, { label: string; cls: string }> = {
  MAKE_NOW: { label: "Make now", cls: "bg-status-success/15 text-status-success" },
  CHANGE_ANGLE: { label: "Change angle", cls: "bg-status-warning/15 text-status-warning" },
  WAIT: { label: "Wait", cls: "bg-status-warning/15 text-status-warning" },
  SKIP: { label: "Skip", cls: "bg-status-danger/15 text-status-danger" },
};
const FORMAT: Record<string, string> = { LONG: "Long-form", SHORT: "Short", BOTH: "Long-form + Short" };
const TYPE: Record<string, string> = {
  UPDATE: "Update",
  EXPLANATION: "Explanation",
  TUTORIAL: "Tutorial / workflow",
  EXPLANATION_DEMO: "Explanation + demo",
  COMPARISON: "Comparison",
  EXPERIMENT: "Test / experiment",
};

function IdeaReport({ report }: { report: StoredIdeaReport }) {
  const v = VERDICT[report.verdict.decision] ?? VERDICT.CHANGE_ANGLE!;
  const b = report.best;
  return (
    <div className="space-y-4">
      <div className="panel p-5 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-md px-2.5 py-1 text-sm font-semibold ${v.cls}`}>{v.label}</span>
          <p className="text-sm font-medium">
            {report.verdict.originalIdea}
            {report.verdict.autoSelected && <span className="ml-2 text-xs text-text-faint">(chosen automatically)</span>}
          </p>
        </div>
        <p className="text-sm text-text-dim whitespace-pre-wrap">{report.verdict.reasoning}</p>
        {report.marketGap && <p className="text-sm"><span className="text-text-dim">Market gap: </span>{report.marketGap}</p>}
      </div>

      <div className="panel p-5 space-y-3">
        <h3 className="text-sm font-semibold text-text-dim uppercase tracking-wide">Best video to make next</h3>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded bg-bg-raised px-2 py-1">{FORMAT[b.format] ?? b.format}</span>
          <span className="rounded bg-bg-raised px-2 py-1">{TYPE[b.contentType] ?? b.contentType}</span>
          <span className="rounded bg-bg-raised px-2 py-1">~{b.durationMinutes < 1 ? `${Math.round(b.durationMinutes * 60)} s` : `${b.durationMinutes} min`}</span>
          {b.testBeforeVideo && <span className="rounded bg-status-warning/15 px-2 py-1 font-semibold text-status-warning">TEST BEFORE VIDEO</span>}
        </div>
        <p className="text-sm"><span className="text-text-dim">Angle: </span>{b.angle}</p>
        <p className="text-sm"><span className="text-text-dim">Promise: </span>{b.promise}</p>
        <div className="grid gap-3 sm:grid-cols-3 text-sm">
          <List title="Hook directions" items={b.hookDirections} />
          <List title="Before recording" items={b.demoRequirements} />
          <List title="Follow-up videos" items={b.followUps} />
        </div>
      </div>

      <div className="panel p-5 space-y-3">
        <h3 className="text-sm font-semibold text-text-dim uppercase tracking-wide">Competitor watch</h3>
        {!report.watch.available && <p className="text-sm text-status-warning">{report.watch.note}</p>}
        {report.competitorWatch.picks.length > 0 ? (
          <ol className="space-y-3">
            {report.competitorWatch.picks.map((p, i) => (
              <li key={i} className="text-sm space-y-0.5">
                <p className="font-medium">
                  {i + 1}. {p.url ? <a href={p.url} target="_blank" rel="noreferrer" className="text-accent-cyan hover:underline">{p.title}</a> : p.title}{" "}
                  <span className="font-normal text-text-dim">· {p.creator}</span>
                </p>
                {p.numbers && <p className="text-xs text-text-faint">{p.numbers}</p>}
                <p className="text-text-dim">Why it works: {p.whyItWorks}</p>
                <p className="text-text-dim">Your gap: {p.gapForKalyan}</p>
              </li>
            ))}
          </ol>
        ) : (
          report.watch.available && <p className="text-sm text-text-dim">No standout videos from your followed creators in the last 14 days.</p>
        )}
        {report.competitorWatch.ownAngle && <p className="text-sm"><span className="text-text-dim">Your own angle{report.competitorWatch.chosen ? ` on “${report.competitorWatch.chosen}”` : ""}: </span>{report.competitorWatch.ownAngle}</p>}
        {report.watch.quiet.length > 0 && <p className="text-xs text-text-faint">No uploads in 14 days: {report.watch.quiet.join(", ")}</p>}
        <p className="text-xs text-text-faint">
          Followed creators are set in <Link href="/settings/rules" className="underline">Step rules</Link>.
        </p>
      </div>

      {report.happeningNow.length > 0 && (
        <div className="panel p-5 space-y-2">
          <h3 className="text-sm font-semibold text-text-dim uppercase tracking-wide">What&apos;s happening now</h3>
          <ul className="space-y-1.5 text-sm">
            {report.happeningNow.map((h, i) => (
              <li key={i}>
                {h.update}{" "}
                {h.source && /^https?:/.test(h.source) && (
                  <a href={h.source} target="_blank" rel="noreferrer" className="text-xs text-accent-cyan hover:underline">source</a>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="text-xs text-text-dim mb-1">{title}</p>
      <ul className="list-disc pl-4 space-y-0.5">
        {items.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </div>
  );
}

function IdeaCard({ idea, projectId, position, recommended }: { idea: typeof schema.videoIdeas.$inferSelect; projectId: string; position: number; recommended: boolean }) {
  async function select() {
    "use server";
    await selectIdeaAction(projectId, idea.id);
  }

  return (
    <div className={`panel p-5 space-y-3 ${idea.isSelected ? "border-accent-cyan/60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-medium text-sm">
          <span className="text-text-faint">#{position} </span>
          {idea.workingTitle}
          {recommended && <span className="ml-2 rounded bg-accent-cyan/15 px-1.5 py-0.5 text-[11px] text-accent-cyan">Recommended</span>}
        </h3>
        <Badge variant="cyan">{idea.overallScore}/100</Badge>
      </div>
      <p className="text-sm text-text-dim italic">&ldquo;{idea.hook}&rdquo;</p>
      <PresentationModeBadge mode={idea.recommendedPresentationMode} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
        <Stat label="Trend" value={idea.trendScore} />
        <Stat label="Evergreen" value={idea.evergreenScore} />
        <Stat label="Click" value={idea.clickPotential} />
        <Stat label="Evidence" value={idea.evidenceStrength} />
        <Stat label="Novelty" value={idea.novelty} />
        <Stat label="Difficulty" value={idea.productionDifficulty} />
      </div>

      {idea.referenceCreator ? <p className="text-xs text-text-faint">Reference: {idea.referenceCreator}</p> : null}
      <p className="text-xs text-text-faint">{idea.whyNow}</p>

      {idea.isSelected ? (
        <Badge variant="success">Selected</Badge>
      ) : (
        <form action={select}>
          <Button type="submit" variant="secondary" className="w-full">
            Select this idea
          </Button>
        </form>
      )}
      <div className="flex justify-end">
        <ConfirmForm action={deleteIdeaAction} fields={{ id: idea.id, projectId }} confirm={`Delete the idea “${idea.workingTitle}”?`} label="Delete idea" />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-bg-raised border border-border-subtle px-2 py-1.5 text-center">
      <p className="text-text-faint">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}
