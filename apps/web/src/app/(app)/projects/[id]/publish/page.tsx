import Link from "next/link";
import { eq, inArray } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { getLatestAgentRun } from "@/lib/agent-status";
import { runPublishingAction, selectTitleAction } from "@/lib/actions/publish";
import { approvePackageAction } from "@/lib/actions/gates";
import { AgentPendingPanel } from "@/components/agent-pending-panel";
import { CopyButton } from "@/components/public/copy-button";
import { Checklist, ResourceEditor } from "./client";

export const dynamic = "force-dynamic";

function clock(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}

function Section({ title, copy, children }: { title: string; copy?: string; children: React.ReactNode }) {
  return (
    <section className="panel p-5 space-y-3 min-w-0">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-dim uppercase tracking-wide">{title}</h3>
        {copy && <CopyButton text={copy} label="Copy" />}
      </div>
      {children}
    </section>
  );
}

const Text = ({ children }: { children: React.ReactNode }) => <p className="text-sm whitespace-pre-wrap break-words">{children}</p>;

export default async function ReadyToPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await ensureSchemaPatches();
  const [pkg] = await db.select().from(schema.publishPackages).where(eq(schema.publishPackages.projectId, id));
  const run = await getLatestAgentRun(id, "PUBLISHING_STRATEGIST");
  const [script] = await db.select({ id: schema.scripts.id }).from(schema.scripts).where(eq(schema.scripts.projectId, id)).limit(1);
  const working = run && (run.status === "QUEUED" || run.status === "RUNNING");

  const [planned] = pkg?.plannedPostId ? await db.select().from(schema.plannedPosts).where(eq(schema.plannedPosts.id, pkg.plannedPostId)) : [];
  const live = planned?.matchedVideoIds.length
    ? await db
        .select({ id: schema.videos.id, title: schema.videos.title, platform: schema.videos.platform, botEnabled: schema.videos.botEnabled })
        .from(schema.videos)
        .where(inArray(schema.videos.id, planned.matchedVideoIds))
    : [];

  async function run_() {
    "use server";
    await runPublishingAction(id);
  }

  const chaptersText = (pkg?.chapters ?? []).map((c) => `${clock(c.startSeconds)} ${c.label}`).join("\n");
  const fullDescription = [pkg?.description, chaptersText && !pkg?.description?.includes("0:00") ? `\nChapters\n${chaptersText}` : "", (pkg?.hashtags ?? []).join(" ")]
    .filter(Boolean)
    .join("\n\n");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Ready to post</h2>
          <p className="text-sm text-text-dim">
            Titles, thumbnail, description, hashtags, pinned comment, Instagram caption and what viewers get by commenting.{" "}
            <Link href="/settings/rules?step=publish#publish" className="text-accent-cyan hover:underline">
              Rules for this step
            </Link>
          </p>
          {run?.providerUsed && <p className="mt-1 text-xs text-text-faint">Last run: {run.providerUsed}</p>}
        </div>
        {script ? (
          <form action={run_}>
            <button type="submit" disabled={Boolean(working)} className="rounded-lg bg-accent-cyan text-bg font-medium text-sm px-4 py-2 disabled:opacity-50">
              {working ? "Writing…" : pkg ? "Write it again" : "Write the package"}
            </button>
          </form>
        ) : (
          <p className="text-sm text-status-warning">
            Write the <Link href={`/projects/${id}/script`} className="underline">script</Link> first.
          </p>
        )}
      </div>

      {(!pkg || (run && run.status !== "COMPLETED")) && <AgentPendingPanel run={run} emptyLabel="No package yet. Click “Write the package” once the script is ready." />}

      {pkg && (
        <>
          {/* The last gate */}
          <div className="panel p-4 flex flex-wrap items-center gap-3">
            {pkg.approvedAt ? (
              <p className="text-sm text-status-success">✓ Package approved {pkg.approvedAt.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}. Post it with the chosen title.</p>
            ) : (
              <>
                <p className="text-sm flex-1">Check the titles, the keyword and what viewers get, then approve. Nothing is posted for you.</p>
                <form action={approvePackageAction}>
                  <input type="hidden" name="projectId" value={id} />
                  <button className="rounded-lg bg-accent-cyan text-bg font-medium text-sm px-4 py-2">Approve package</button>
                </form>
              </>
            )}
          </div>

          {/* Comment bot hand-off */}
          <div className={`panel p-4 text-sm border-l-4 ${live.length ? "border-l-status-success" : "border-l-accent-cyan"}`}>
            {live.length ? (
              <div className="space-y-1">
                <p className="font-medium">Live and set up ✅</p>
                {live.map((v) => (
                  <p key={v.id} className="text-text-dim">
                    {v.platform === "YOUTUBE" ? "YouTube" : "Instagram"}: “{v.title}” · keyword <b>{pkg.commentKeyword}</b> · bot {v.botEnabled ? "on" : "off"} ·{" "}
                    <Link href="/videos" className="text-accent-cyan">
                      open
                    </Link>
                  </p>
                ))}
              </div>
            ) : (
              <p>
                <b>Comment bot:</b> when a video titled like “{pkg.selectedTitle}” goes live, it gets the keyword <b>{pkg.commentKeyword}</b>, the{" "}
                {pkg.resourceKind ?? "resource"} below, and its bot switches on automatically.
              </p>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Titles">
              <div className="space-y-2">
                {(pkg.titleOptions ?? []).map((t) => {
                  const chosen = t.title === pkg.selectedTitle;
                  return (
                    <div key={t.title} className={`rounded-lg border p-3 ${chosen ? "border-accent-cyan/60 bg-accent-cyan/5" : "border-border"}`}>
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-medium break-words">{t.title}</p>
                        <span className="shrink-0 text-xs tabular-nums text-text-dim">{t.score}</span>
                      </div>
                      {t.rationale && <p className="mt-1 text-xs text-text-dim">{t.rationale}</p>}
                      <div className="mt-2 flex items-center gap-2">
                        {chosen ? (
                          <span className="text-xs text-accent-cyan">✓ Chosen</span>
                        ) : (
                          <form action={selectTitleAction}>
                            <input type="hidden" name="projectId" value={id} />
                            <input type="hidden" name="title" value={t.title} />
                            <button className="rounded-md border border-border px-2.5 py-1 text-xs text-text-dim hover:text-text">Use this</button>
                          </form>
                        )}
                        <CopyButton text={t.title} label="Copy" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>

            <Section title="Thumbnail ideas">
              <ul className="space-y-2.5">
                {(pkg.thumbnailConcepts ?? []).map((t, i) => (
                  <li key={i} className="text-sm">
                    <span className="inline-block rounded bg-bg-raised px-2 py-0.5 font-semibold tracking-wide">{t.text}</span>
                    <span className="block mt-1 text-text-dim">{t.concept}</span>
                  </li>
                ))}
              </ul>
            </Section>
          </div>

          <Section title="YouTube description" copy={fullDescription}>
            <Text>{fullDescription}</Text>
          </Section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Pinned comment" copy={pkg.pinnedComment ?? ""}>
              <Text>{pkg.pinnedComment}</Text>
            </Section>
            <Section title="Instagram caption" copy={pkg.instagramCaption ?? ""}>
              <Text>{pkg.instagramCaption}</Text>
            </Section>
            <Section title="Hashtags" copy={(pkg.hashtags ?? []).join(" ")}>
              <Text>{(pkg.hashtags ?? []).join(" ")}</Text>
            </Section>
            <Section title="YouTube tags" copy={(pkg.keywords ?? []).join(", ")}>
              <Text>{(pkg.keywords ?? []).join(", ")}</Text>
            </Section>
          </div>

          <Section title={`What viewers get · comment ${pkg.commentKeyword ?? ""}`}>
            <ResourceEditor projectId={id} keyword={pkg.commentKeyword ?? ""} name={pkg.resourceName ?? ""} kind={pkg.resourceKind ?? "resource"} text={pkg.resourceText ?? ""} />
          </Section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Posting checklist">
              <Checklist projectId={id} items={pkg.checklist ?? []} />
            </Section>
            {(pkg.shortsIdeas ?? []).length > 0 && (
              <Section title="Shorts / Reels from this video">
                <div className="space-y-3">
                  {(pkg.shortsIdeas ?? []).map((s, i) => (
                    <div key={i} className="text-sm space-y-1">
                      <p className="font-medium">{s.title}</p>
                      <p className="text-text-dim">Hook: {s.hook}</p>
                      <p className="text-xs text-text-dim whitespace-pre-wrap">{s.script}</p>
                    </div>
                  ))}
                </div>
              </Section>
            )}
          </div>

          {(pkg.communityPost || pkg.disclosures || (pkg.sourceList ?? []).length > 0) && (
            <div className="grid gap-4 lg:grid-cols-2">
              {pkg.communityPost && (
                <Section title="Community post" copy={pkg.communityPost}>
                  <Text>{pkg.communityPost}</Text>
                </Section>
              )}
              {(pkg.sourceList ?? []).length > 0 && (
                <Section title="Sources">
                  <ul className="space-y-1 text-sm">
                    {(pkg.sourceList ?? []).map((s) => (
                      <li key={s.url} className="break-words">
                        <a href={s.url} target="_blank" rel="noreferrer" className="text-accent-cyan hover:underline">
                          {s.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
              {pkg.disclosures && (
                <Section title="Disclosures">
                  <Text>{pkg.disclosures}</Text>
                </Section>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
