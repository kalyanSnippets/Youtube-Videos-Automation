import Link from "next/link";
import { eq, asc, desc } from "drizzle-orm";
import { ArrowRight, Flame, RefreshCw, Search, Sparkles, TrendingUp, Users } from "lucide-react";
import { isIdeaResearchReport, type CreatorCard, type CreatorReference, type IdeaResearchReport, type StoredIdeaReport, type Suggestion } from "@yaos/agents";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { rerunIdeaResearch } from "@/lib/actions/ideas";
import { getLatestAgentRun } from "@/lib/agent-status";
import { AgentPendingPanel } from "@/components/agent-pending-panel";
import { AutoRefresh } from "@/components/auto-refresh";
import { LegacyIdeas } from "./legacy";
import { PickButton } from "./pick";

// Re-running starts the research in the background via after(); this lets that work keep running.
export const maxDuration = 300;
export const dynamic = "force-dynamic";

function fmt(n: number | null | undefined) {
  if (n == null) return "–";
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n);
}

function age(days: number) {
  if (days < 1) return "today";
  if (days < 2) return "1 day ago";
  return `${Math.round(days)} days ago`;
}

export default async function IdeaResearchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await ensureSchemaPatches();
  const [ideas, latestRun, [project]] = await Promise.all([
    db.select().from(schema.videoIdeas).where(eq(schema.videoIdeas.projectId, id)).orderBy(asc(schema.videoIdeas.rank), desc(schema.videoIdeas.overallScore)),
    getLatestAgentRun(id, "IDEA_RESEARCH"),
    db.select({ ideaReport: schema.projects.ideaReport, selectedIdeaId: schema.projects.selectedIdeaId }).from(schema.projects).where(eq(schema.projects.id, id)),
  ]);
  const raw = project?.ideaReport ?? null;
  const selectedId = ideas.find((i) => i.isSelected)?.id ?? project?.selectedIdeaId ?? null;
  const selected = ideas.find((i) => i.id === selectedId) ?? null;

  async function rerun() {
    "use server";
    await rerunIdeaResearch(id);
  }

  const runActive = latestRun && (latestRun.status === "QUEUED" || latestRun.status === "RUNNING");
  const report = isIdeaResearchReport(raw) ? raw : null;
  const running = runActive || report?.status === "running";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Idea &amp; Research</h2>
          <p className="text-sm text-text-dim">
            The best videos on the topic from all of YouTube (last 30 days), and 3 ideas in your style from each.{" "}
            <Link href="/settings/rules#ideas" className="text-accent-cyan hover:underline">
              Rules &amp; creators
            </Link>
          </p>
          {report?.model && <p className="mt-1 text-xs text-text-faint">Made by {report.model}{report.focus ? ` · focus: “${report.focus}”` : ""}</p>}
        </div>
        <form action={rerun}>
          <button disabled={Boolean(running)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm text-text-dim hover:text-text disabled:opacity-50">
            <RefreshCw size={14} /> {running ? "Researching…" : "Research again"}
          </button>
        </form>
      </div>

      {selected && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-status-success/40 bg-status-success/10 p-4">
          <p className="flex-1 min-w-0 text-sm">
            <span className="text-status-success font-semibold">Your pick: </span>
            {selected.workingTitle}
          </p>
          <Link href={`/projects/${id}/next-step`} className="inline-flex items-center gap-1.5 rounded-lg bg-accent-cyan px-4 py-2 text-sm font-semibold text-bg">
            Continue to script <ArrowRight size={15} />
          </Link>
        </div>
      )}

      {running && <Running report={report} />}

      {report ? (
        <V2Report report={report} projectId={id} selectedId={selectedId} />
      ) : ideas.length > 0 ? (
        <LegacyIdeas projectId={id} ideas={ideas} report={raw as StoredIdeaReport | null} />
      ) : (
        !running && <AgentPendingPanel run={latestRun} emptyLabel="No research yet. Click “Research again” to start." />
      )}
    </div>
  );
}

function Running({ report }: { report: IdeaResearchReport | null }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-accent-cyan/40 bg-accent-cyan/5 p-5">
      <AutoRefresh intervalMs={4000} />
      <div className="flex items-center gap-3">
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-cyan opacity-60" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-accent-cyan" />
        </span>
        <p className="text-sm font-medium">{report?.phase ?? "Starting the research…"}</p>
      </div>
      <p className="mt-1 pl-6 text-xs text-text-dim">Hermes is working. This page updates by itself; it usually takes 1–3 minutes.</p>
    </div>
  );
}

function V2Report({ report, projectId, selectedId }: { report: IdeaResearchReport; projectId: string; selectedId: string | null }) {
  return (
    <div className="space-y-8">
      {report.status === "failed" && (
        <div className="rounded-xl border border-status-danger/40 bg-status-danger/10 p-4 text-sm">
          <p className="font-semibold text-status-danger">The research didn&apos;t finish.</p>
          {report.errors.some((e) => /usage limit/i.test(e)) && (
            <p className="my-1">
              Your AI models ran out of quota. Add or change the backup models in{" "}
              <Link href="/settings#ai-models" className="text-accent-cyan underline">
                Settings → AI models
              </Link>
              , or click “Research again” after the limit resets.
            </p>
          )}
          {report.errors.map((e, i) => (
            <p key={i} className="text-text-dim">
              {e}
            </p>
          ))}
        </div>
      )}

      {report.market && (
        <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-accent-cyan/10 via-bg-raised to-accent-purple/10 p-5 sm:p-7 space-y-5">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-accent-purple/15 blur-3xl" />
          <div className="relative space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-accent-cyan">
              <TrendingUp size={14} /> Market now
            </span>
            <p className="text-sm sm:text-base max-w-3xl">{report.market.summary}</p>
          </div>
          {report.market.trends.length > 0 && (
            <div className="relative flex flex-wrap gap-2">
              {report.market.trends.map((t, i) => (
                <div key={i} className="rounded-xl border border-border bg-bg/70 px-3 py-2 text-xs max-w-xs">
                  <p className="font-semibold">
                    {t.source && /^https?:/.test(t.source) ? (
                      <a href={t.source} target="_blank" rel="noreferrer" className="hover:text-accent-cyan">
                        {t.trend} ↗
                      </a>
                    ) : (
                      t.trend
                    )}
                  </p>
                  <p className="text-text-dim">{t.why}</p>
                </div>
              ))}
            </div>
          )}
          {report.market.gapIdeas.length > 0 && (
            <div className="relative space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-text-dim">Gaps nobody has covered well</p>
              <div className="grid gap-3 md:grid-cols-3">
                {report.market.gapIdeas.map((s, i) => (
                  <SuggestionCard key={i} s={s} projectId={projectId} selectedId={selectedId} accent />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {report.references && (
        <section className="space-y-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-text-dim">
              <Search size={15} /> Top videos on {report.topics?.length ? report.topics.join(", ") : "this topic"}
            </h3>
            <p className="mt-1 text-xs text-text-faint">
              From all of YouTube, last 30 days{report.compared ? `: ${report.compared} videos compared` : ""}
              {report.queries?.length ? ` (searched: ${report.queries.map((q) => `“${q}”`).join(", ")})` : ""}. Ranked by outlier (vs the channel&apos;s
              normal), views per hour, reach and engagement.
            </p>
          </div>
          {report.references.length === 0 && <p className="text-sm text-text-dim">No reference videos found. See the note above.</p>}
          {report.references.map((c, i) => (
            <CreatorSection key={`${c.reference?.videoId ?? c.name}-${i}`} c={c} projectId={projectId} selectedId={selectedId} rank={i + 1} />
          ))}
        </section>
      )}

      {report.followed && report.followed.length > 0 && <Followed list={report.followed} />}

      {report.creators.length > 0 && (
        <section className="space-y-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-text-dim">
            <Users size={15} /> From the creators you follow
          </h3>
          {report.creators.map((c, i) => (
            <CreatorSection key={`${c.name}-${i}`} c={c} projectId={projectId} selectedId={selectedId} />
          ))}
        </section>
      )}
    </div>
  );
}

function Followed({ list }: { list: CreatorReference[] }) {
  const withVideo = list.filter((c) => c.reference);
  const quiet = list.filter((c) => !c.reference).map((c) => c.channelTitle ?? c.name);
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-text-dim">
        <Users size={15} /> What your creators did on it
      </h3>
      {withVideo.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {withVideo.map((c) => {
            const v = c.reference!;
            return (
              <a key={v.videoId} href={v.url} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-xl border border-border bg-bg-raised">
                <div className="relative aspect-video">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={v.thumbnail} alt="" className="h-full w-full object-cover" />
                  {v.vsNormal >= 1.2 && <span className="absolute left-2 top-2 rounded-full bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-orange-300">{v.vsNormal}× normal</span>}
                </div>
                <div className="p-2.5 space-y-0.5">
                  <p className="text-xs font-semibold text-text-dim">{c.channelTitle ?? c.name}</p>
                  <p className="text-sm leading-snug line-clamp-2 group-hover:text-accent-cyan">{v.title}</p>
                  <p className="text-xs text-text-faint">
                    {fmt(v.views)} views · {age(v.ageDays)}
                  </p>
                </div>
              </a>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-text-dim">None of them posted on this topic in the last 30 days.</p>
      )}
      {quiet.length > 0 && withVideo.length > 0 && <p className="text-xs text-text-faint">Nothing on this topic from: {quiet.join(", ")}</p>}
    </section>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-lg bg-bg px-2 py-1.5" title={hint}>
      <p className="text-[10px] uppercase tracking-wide text-text-faint">{label}</p>
      <p className="text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function CreatorSection({ c, projectId, selectedId, rank }: { c: CreatorCard; projectId: string; selectedId: string | null; rank?: number }) {
  const v = c.reference;
  return (
    <div className="panel p-4 sm:p-5 space-y-4">
      <div className="flex items-center gap-3">
        {rank && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-cyan/15 text-sm font-bold text-accent-cyan">#{rank}</span>}
        {c.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.avatar} alt="" className="h-10 w-10 rounded-full border border-border object-cover" />
        ) : (
          <span className="grid h-10 w-10 place-items-center rounded-full bg-bg-raised text-sm font-semibold">{c.name.slice(0, 1)}</span>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-semibold truncate">
            {c.channelTitle ?? c.name}
            {c.discovered && <span className="ml-2 rounded-full bg-accent-purple/15 px-2 py-0.5 text-[11px] font-medium text-accent-purple">Found by Hermes</span>}
          </p>
          <p className="text-xs text-text-faint">
            {c.handle ? `${c.handle.replace(/^@?/, "@")} · ` : ""}
            {c.subscribers ? `${fmt(c.subscribers)} subscribers` : "subscribers hidden"}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="space-y-2">
          {v ? (
            <a href={v.url} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-xl border border-border bg-bg-raised">
              <div className="relative aspect-video">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.thumbnail} alt="" className="h-full w-full object-cover transition group-hover:scale-[1.03]" />
                {v.vsNormal >= 1.2 && (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-orange-300">
                    <Flame size={12} /> {v.vsNormal}× their normal
                  </span>
                )}
                {v.isShort && <span className="absolute right-2 top-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold">SHORT</span>}
              </div>
              <div className="p-3 space-y-1">
                <p className="text-sm font-medium leading-snug line-clamp-2 group-hover:text-accent-cyan">{v.title}</p>
                <p className="text-xs text-text-faint">
                  {fmt(v.views)} views · {age(v.ageDays)}
                </p>
              </div>
            </a>
          ) : (
            <div className="rounded-xl border border-dashed border-border p-4 text-xs text-text-dim">No reference video.</div>
          )}
          {v?.score != null && (
            <div className="grid grid-cols-4 gap-1.5 text-center">
              <Metric label="Score" value={String(v.score)} hint="0-100 blend: outlier 40%, views/hour 25%, reach 20%, engagement 15%" />
              <Metric label="Views/hr" value={fmt(v.viewsPerHour)} hint="Views per hour since it was posted" />
              <Metric label="Reach" value={v.reach != null ? `${v.reach}%` : "–"} hint="Views as a % of the channel's subscribers" />
              <Metric label="Engage" value={`${v.engagement ?? 0}%`} hint="(likes + comments) / views" />
            </div>
          )}
          {c.whyItWorks && (
            <p className="text-xs text-text-dim">
              <span className="font-semibold text-text">Why it works: </span>
              {c.whyItWorks}
            </p>
          )}
          {c.note && <p className="text-xs text-status-warning">{c.note}</p>}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-dim">3 ideas in your style</p>
          {c.suggestions.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-3">
              {c.suggestions.map((s, i) => (
                <SuggestionCard key={i} s={s} projectId={projectId} selectedId={selectedId} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-text-dim">{c.error ? (/usage limit/i.test(c.error) ? "No ideas: the AI models are out of quota (see above)." : `Couldn't write ideas for this video: ${c.error.slice(0, 160)}`) : "No ideas for this video this time."}</p>
          )}
        </div>
      </div>
    </div>
  );
}

const EFFORT: Record<string, string> = { LOW: "Easy", MEDIUM: "Medium", HIGH: "Big build" };

function SuggestionCard({ s, projectId, selectedId, accent }: { s: Suggestion; projectId: string; selectedId: string | null; accent?: boolean }) {
  const picked = Boolean(s.ideaId && s.ideaId === selectedId);
  return (
    <div
      className={`flex flex-col gap-2 rounded-xl border p-3.5 transition ${
        picked ? "border-status-success/60 bg-status-success/5" : accent ? "border-accent-cyan/30 bg-bg/70" : "border-border bg-bg-raised hover:border-accent-cyan/40"
      }`}
    >
      <div className="flex items-center gap-1.5 text-[11px]">
        <span className={`rounded px-1.5 py-0.5 font-semibold ${s.format === "SHORT" ? "bg-accent-purple/15 text-accent-purple" : "bg-accent-cyan/15 text-accent-cyan"}`}>
          {s.format === "SHORT" ? "Short" : "Long"}
        </span>
        <span className="rounded bg-bg px-1.5 py-0.5 text-text-dim">{EFFORT[s.effort] ?? s.effort}</span>
        <span className="ml-auto inline-flex items-center gap-1 font-semibold tabular-nums">
          <Sparkles size={11} className="text-accent-cyan" />
          {s.score}
        </span>
      </div>
      <p className="text-sm font-semibold leading-snug">{s.title}</p>
      <p className="text-xs italic text-text-dim">“{s.hook}”</p>
      <p className="text-xs text-text-dim">{s.angle}</p>
      <p className="text-xs text-text-faint flex-1">{s.whyItWillWork}</p>
      {s.ideaId ? <PickButton projectId={projectId} ideaId={s.ideaId} title={s.title} selected={picked} /> : null}
    </div>
  );
}
