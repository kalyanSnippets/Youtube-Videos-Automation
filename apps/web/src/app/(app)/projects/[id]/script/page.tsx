import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { isScriptPlan, type ScriptFormat, type ScriptLanguage, type ScriptPlan, type VideoType } from "@yaos/agents";
import { AutoRefresh } from "@/components/auto-refresh";
import { ScriptSetup, ScriptView, type ScriptVersionView } from "./client";

// Writing runs in the background via after(); this lets that work keep running.
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Step 2 · Script: pick the format and language, Hermes writes a teleprompter script, change any part, approve. */
export default async function ScriptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  const { id } = await params;
  const { v } = await searchParams;
  await ensureSchemaPatches();
  const [[idea], rows] = await Promise.all([
    db.select().from(schema.videoIdeas).where(and(eq(schema.videoIdeas.projectId, id), eq(schema.videoIdeas.isSelected, true))),
    db.select().from(schema.scripts).where(eq(schema.scripts.projectId, id)).orderBy(desc(schema.scripts.version)),
  ]);

  if (!idea) {
    return (
      <div className="panel mx-auto max-w-xl space-y-3 p-6 text-center">
        <h2 className="text-lg font-semibold">Step 2 · Script</h2>
        <p className="text-sm text-text-dim">Pick an idea in Step 1 first, then Hermes writes the script for it.</p>
        <Link href={`/projects/${id}/ideas`} className="inline-block rounded-lg bg-accent-cyan px-4 py-2 text-sm font-semibold text-bg">
          ← Go to Idea &amp; Research
        </Link>
      </div>
    );
  }

  // Only scripts made by this step (older steps' drafts have no plan).
  const versions = rows.filter((r) => isScriptPlan(r.plan));
  const latest = versions[0];
  const latestPlan = latest?.plan as ScriptPlan | undefined;
  const writing = latestPlan?.status === "writing" && Date.now() - new Date(latestPlan.startedAt).getTime() < 15 * 60_000;
  const failed = latestPlan?.status === "failed" ? latestPlan : null;
  const done = versions.filter((r) => (r.plan as ScriptPlan).status === "done");
  const shown = done.find((r) => String(r.version) === v) ?? done[0];
  const lastDone = done[0]?.plan as ScriptPlan | undefined;
  const lastChoice = lastDone?.request;
  const approved = done.find((r) => r.status === "APPROVED");

  const view = (r: (typeof done)[number]): ScriptVersionView => {
    const p = r.plan as ScriptPlan;
    return {
      id: r.id,
      version: r.version,
      status: r.status,
      format: p.request.format,
      language: p.request.language,
      title: p.title ?? idea.workingTitle,
      keyword: p.keyword ?? null,
      study: p.study ?? null,
      videoType: p.videoType ?? null,
      research: p.research ?? null,
      concept: p.concept ?? null,
      cueSheet: p.cueSheet ?? [],
      production: p.production ?? [],
      resources: p.resources ?? [],
      references: p.references ?? [],
      parts: p.parts,
      words: r.estimatedWordCount ?? 0,
      seconds: r.estimatedDurationSeconds ?? 0,
      model: p.model ?? null,
      change: p.request.kind === "part" ? `Changed “${p.parts.find((x) => x.id === p.request.partId)?.label ?? "one part"}”${p.request.feedback ? `: ${p.request.feedback}` : ""}` : p.request.feedback ? `Notes: ${p.request.feedback}` : null,
      createdAt: r.createdAt.toISOString(),
    };
  };

  const writingWhat =
    latestPlan?.request.kind === "part"
      ? `Hermes is rewriting “${(versions.find((r) => r.id === latestPlan.request.fromScriptId)?.plan as ScriptPlan | undefined)?.parts.find((p) => p.id === latestPlan.request.partId)?.label ?? "that part"}”…`
      : (latestPlan?.phase ?? "Hermes is working on your script…");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Script</h2>
        <p className="text-sm text-text-dim">Hermes checks the facts on the web, studies the reference videos, then writes a detailed teleprompter script, like you talking to a friend. Change any part, or write it again.</p>
      </div>

      <div className="panel space-y-1.5 p-4">
        <p className="text-xs uppercase tracking-wide text-text-faint">Your idea</p>
        <p className="font-semibold">{idea.workingTitle}</p>
        {idea.hook && <p className="text-sm italic text-text-dim">“{idea.hook}”</p>}
        {idea.referenceCreator && (
          <p className="text-xs text-text-faint">
            Based on {idea.referenceCreator}
            {idea.referenceVideoUrl && (
              <>
                {" · "}
                <a href={idea.referenceVideoUrl} target="_blank" rel="noreferrer" className="text-accent-cyan hover:underline">
                  reference video
                </a>
              </>
            )}
          </p>
        )}
      </div>

      {writing && (
        <div className="relative overflow-hidden rounded-2xl border border-accent-cyan/40 bg-accent-cyan/5 p-5">
          <AutoRefresh intervalMs={4000} />
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-cyan opacity-60" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-accent-cyan" />
            </span>
            <p className="text-sm font-medium">{writingWhat}</p>
          </div>
          <p className="mt-1 pl-6 text-xs text-text-dim">
            This page updates by itself. {latestPlan?.request.kind === "part" ? "Usually under a minute." : "First the facts are checked on the web, then the script is written. Usually 2–5 minutes."}
          </p>
        </div>
      )}

      {failed && !writing && (
        <div className="rounded-xl border border-status-danger/40 bg-status-danger/10 p-4 text-sm">
          <p className="font-semibold text-status-danger">The last script didn&apos;t finish.</p>
          {/usage limit/i.test(failed.error ?? "") ? (
            <p className="my-1">
              Your AI models ran out of quota. Add or change the backup models in{" "}
              <Link href="/settings#ai-models" className="text-accent-cyan underline">
                Settings → AI models
              </Link>
              , then try again.
            </p>
          ) : (
            <p className="my-1 text-text-dim">{failed.error}</p>
          )}
          <p className="text-text-dim">Try again below{shown ? ". Your earlier version is still here." : "."}</p>
        </div>
      )}

      <ScriptSetup
        projectId={id}
        busy={Boolean(writing)}
        hasScript={Boolean(shown)}
        defaultFormat={(lastChoice?.format ?? "LONG") as ScriptFormat}
        defaultLanguage={(lastChoice?.language ?? "en") as ScriptLanguage}
        defaultVideoType={(lastDone?.videoType ?? "AUTO") as VideoType | "AUTO"}
      />

      {shown ? (
        <ScriptView
          projectId={id}
          busy={Boolean(writing)}
          script={view(shown)}
          versions={done.map((r) => ({ version: r.version, status: r.status, label: (r.plan as ScriptPlan).request.kind === "part" ? "part change" : "full" }))}
          approvedVersion={approved?.version ?? null}
        />
      ) : (
        !writing && <p className="text-center text-sm text-text-dim">No script yet. Pick the format and language above, then click “Write my script”.</p>
      )}
    </div>
  );
}
