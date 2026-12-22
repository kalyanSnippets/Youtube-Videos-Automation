"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Copy, ImagePlus, RefreshCw, Rocket, Star } from "lucide-react";
import type { PackageContent, PackageResource, PackageReview } from "@yaos/database";
import { addImageAction, approveAction, chooseImageAction, editAction, postInstagramAction, redoAction, retryAction } from "@/lib/actions/upload-package";
import { inputClass } from "@/components/form-fields";
import { cn } from "@/lib/utils";
import { shrink } from "../face-photos";

type Part = "youtube" | "instagram" | "resources" | "thumbnails";

const PART_LABEL: Record<string, string> = { analysis: "Analysis", youtube: "YouTube", instagram: "Instagram", resources: "Resources", thumbnails: "Pictures" };

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, okText: string) =>
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error ?? "Something went wrong" });
      router.refresh();
    });
  return { pending, msg, run };
}

function Msg({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return <p className={cn("text-sm", msg.ok ? "text-status-success" : "text-status-danger")}>{msg.text}</p>;
}

function Verdict({ review }: { review?: PackageReview }) {
  if (!review) return null;
  const tone =
    review.verdict === "needs_you"
      ? "bg-status-warning/10 text-status-warning border-status-warning/30"
      : "bg-status-success/10 text-status-success border-status-success/30";
  const label = review.verdict === "pass" ? "Reviewer: passed" : review.verdict === "fixed" ? "Reviewer: fixed, then passed" : "Reviewer: needs your eye";
  return (
    <span className={cn("badge border", tone)} title={review.notes.join("\n")}>
      {review.verdict === "needs_you" ? <AlertTriangle size={12} /> : <Check size={12} />} {label} · {review.score}
    </span>
  );
}

export function ReviewChips({ reviews }: { reviews: Partial<Record<string, PackageReview>> }) {
  const entries = Object.entries(reviews).filter(([, r]) => r);
  if (!entries.length) return null;
  return (
    <section className="flex flex-wrap gap-2" aria-label="Review results">
      {entries.map(([part, r]) => (
        <span
          key={part}
          title={r!.notes.join("\n") || "No problems found"}
          className={cn(
            "badge border",
            r!.verdict === "needs_you" ? "bg-status-warning/10 text-status-warning border-status-warning/30" : "bg-status-success/10 text-status-success border-status-success/30",
          )}
        >
          {r!.verdict === "needs_you" ? <AlertTriangle size={12} /> : <Check size={12} />}
          {PART_LABEL[part] ?? part} {r!.score}
        </span>
      ))}
    </section>
  );
}

function ReviewNotes({ review }: { review?: PackageReview }) {
  if (!review?.notes.length || review.verdict !== "needs_you") return null;
  return (
    <div className="rounded-lg border border-status-warning/30 bg-status-warning/5 p-3 text-sm">
      <p className="font-medium text-status-warning">The reviewer wants you to check:</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-text-dim">
        {review.notes.map((n, i) => (
          <li key={i}>{n}</li>
        ))}
      </ul>
    </div>
  );
}

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-text-dim hover:bg-bg-raised hover:text-text"
    >
      {done ? <Check size={12} /> : <Copy size={12} />} {done ? "Copied" : "Copy"}
    </button>
  );
}

function RedoBox({ id, part, disabled }: { id: string; part: Part; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const { pending, msg, run } = useAction();
  if (disabled) return null;
  return (
    <div className="space-y-2">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-sm text-text-dim hover:text-text">
          <RefreshCw size={14} /> Redo with feedback
        </button>
      ) : (
        <div className="space-y-2 rounded-lg border border-border bg-bg-raised/50 p-3">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className={inputClass} placeholder="What should Hermes change? e.g. shorter titles, mention Claude Code, more excited face" />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => redoAction(id, part, text), "Hermes is redoing it. This page updates when it's done.")}
              className="rounded-lg bg-accent-cyan px-3 py-1.5 text-sm font-medium text-bg disabled:opacity-50"
            >
              {pending ? "Sending…" : "Redo"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-1.5 text-sm text-text-dim">
              Cancel
            </button>
          </div>
        </div>
      )}
      <Msg msg={msg} />
    </div>
  );
}

function Section({ title, review, children, right }: { title: string; review?: PackageReview; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="panel p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        <div className="flex items-center gap-2">
          {right}
          <Verdict review={review} />
        </div>
      </div>
      <ReviewNotes review={review} />
      {children}
    </section>
  );
}

// ------------------------------------------------------------------ Approve / Retry

export function ApproveBar(p: {
  id: string;
  status: string;
  platforms: string[];
  youtubeConnected: boolean;
  instagramConnected: boolean;
  hasDraft: boolean;
  needsYou: string[];
  redoing: boolean;
  /** From the Drive folder: YouTube Private draft on approve, Instagram later. */
  draftMode?: boolean;
}) {
  const { pending, msg, run } = useAction();
  const [schedule, setSchedule] = useState(false);
  const [when, setWhen] = useState("");
  if (p.status !== "ready" && p.status !== "failed") return null;
  const missing = [
    p.platforms.includes("youtube") && !p.youtubeConnected ? "YouTube" : null,
    p.platforms.includes("instagram") && !p.instagramConnected ? "Instagram" : null,
  ].filter(Boolean);
  const where = p.platforms.map((x) => (x === "youtube" ? "YouTube" : "Instagram")).join(" + ") || "nowhere";
  return (
    <section className="panel border-accent-cyan/40 p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">Ready for your OK</p>
          <p className="text-sm text-text-dim">
            {p.draftMode ? (
              <>
                Nothing is uploaded yet. Approving saves it to YouTube as a <b>Private draft</b> with everything filled in, sets up the comment bot, and puts the
                guide page live. The Instagram Reel waits: you get a &ldquo;Post to Instagram&rdquo; button for when you want it live.
              </>
            ) : (
              <>
                Nothing is uploaded yet. Check the parts below, edit anything, then publish: it uploads to {where} and goes live (or is scheduled). The resource
                goes live for the comment bot and the website at the same time.
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!p.draftMode && <label className="flex items-center gap-1.5 text-sm text-text-dim">
            <input type="checkbox" checked={schedule} onChange={(e) => setSchedule(e.target.checked)} /> Schedule
          </label>}
          {schedule && <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={cn(inputClass, "w-auto")} />}
          <button
            type="button"
            disabled={pending || p.redoing || missing.length > 0 || (schedule && !when)}
            onClick={() => {
              if (p.needsYou.length && !confirm(`Under 90: ${p.needsYou.map((n) => PART_LABEL[n] ?? n).join(", ")}. Publish anyway?`)) return;
              if (p.draftMode) {
                if (!confirm("Save it to YouTube as a Private draft and set up the comment bot? (Instagram waits for your “Post to Instagram”.)")) return;
                run(() => approveAction(p.id, null), "Uploading to YouTube as a draft… this page updates as it goes.");
                return;
              }
              if (!confirm(schedule ? `Schedule on ${where} for ${new Date(when).toLocaleString()}?` : `Publish now on ${where}?`)) return;
              run(() => approveAction(p.id, schedule && when ? new Date(when).toISOString() : null), schedule ? "Scheduled." : "Publishing… this page updates as it goes.");
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent-cyan px-4 py-2.5 text-sm font-semibold text-bg hover:brightness-110 disabled:opacity-50"
          >
            <Rocket size={15} /> {pending ? "Starting…" : p.draftMode ? "Approve: save as drafts" : schedule ? "Approve & schedule" : "Approve & publish"}
          </button>
        </div>
      </div>
      {schedule && p.platforms.includes("instagram") && (
        <p className="text-xs text-text-dim">Instagram can&apos;t schedule through apps: the Reel goes up when you approve; YouTube waits for the time you pick.</p>
      )}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-text-dim">Post on:</span>
        {(["youtube", "instagram"] as const).map((x) => (
          <label key={x} className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1">
            <input
              type="checkbox"
              disabled={pending}
              checked={p.platforms.includes(x)}
              onChange={(e) =>
                run(() => editAction(p.id, { platforms: e.target.checked ? [...p.platforms, x] : p.platforms.filter((y) => y !== x) }), "Saved.")
              }
            />
            {x === "youtube" ? "YouTube" : "Instagram Reel"}
          </label>
        ))}
      </div>
      {missing.length > 0 && <p className="text-sm text-status-warning">Connect {missing.join(" and ")} on Comment Bot → Setup first, or untick it above.</p>}
      {p.needsYou.length > 0 && <p className="text-sm text-status-warning">Scored under 90: {p.needsYou.map((n) => PART_LABEL[n] ?? n).join(", ")}. Use “Redo with feedback”, edit it, or pick another picture before you publish.</p>}
      {p.redoing && <p className="text-sm text-text-dim">Hermes is redoing a part…</p>}
      <Msg msg={msg} />
    </section>
  );
}

/** Drafts mode: the Reel waits until Kalyan presses this. */
export function PostInstagramButton({ id, connected }: { id: string; connected: boolean }) {
  const { pending, msg, run } = useAction();
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending || !connected}
        onClick={() => {
          if (!confirm("Post the Reel to Instagram now? It goes live straight away (Instagram has no drafts for apps).")) return;
          run(() => postInstagramAction(id), "Posting to Instagram… this page updates as it goes.");
        }}
        className="inline-flex items-center gap-1.5 rounded-lg bg-accent-cyan px-4 py-2.5 text-sm font-semibold text-bg hover:brightness-110 disabled:opacity-50"
      >
        <Rocket size={15} /> {pending ? "Starting…" : "Post to Instagram"}
      </button>
      {!connected && <p className="text-sm text-status-warning">Connect Instagram on Comment Bot → Setup first.</p>}
      <Msg msg={msg} />
    </div>
  );
}

export function RetryButton({ id }: { id: string }) {
  const { pending, msg, run } = useAction();
  return (
    <div className="space-y-2">
      <button type="button" disabled={pending} onClick={() => run(() => retryAction(id), "Trying again…")} className="rounded-lg border border-border bg-bg-raised px-3.5 py-2 text-sm font-medium hover:border-accent-cyan/50 disabled:opacity-50">
        {pending ? "Starting…" : "Try again"}
      </button>
      <Msg msg={msg} />
    </div>
  );
}

// ------------------------------------------------------------------ Pictures

export function ImagesSection(p: {
  id: string;
  editable: boolean;
  instagram: boolean;
  images: { id: string; kind: "thumbnail" | "cover"; chosen: boolean; score: number | null; notes: string[]; text: string }[];
  review?: PackageReview;
}) {
  const { pending, msg, run } = useAction();
  const upload = useRef<HTMLInputElement>(null);
  const [uploadKind, setUploadKind] = useState<"thumbnail" | "cover">("thumbnail");
  const groups = (["thumbnail", "cover"] as const).filter((k) => k === "thumbnail" || p.instagram);
  return (
    <Section title="Thumbnail & cover" review={p.review}>
      {groups.map((kind) => {
        const list = p.images.filter((i) => i.kind === kind);
        return (
          <div key={kind} className="space-y-2">
            <p className="text-sm font-medium">{kind === "thumbnail" ? "YouTube thumbnails (16:9)" : "Instagram covers (9:16)"}</p>
            {list.length === 0 && <p className="text-sm text-text-dim">None yet.</p>}
            <div className={cn("grid gap-3", kind === "thumbnail" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2 sm:grid-cols-3")}>
              {list.map((img) => (
                <figure key={img.id} className={cn("overflow-hidden rounded-xl border-2", img.chosen ? "border-accent-cyan" : "border-transparent")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/package-media/${p.id}?kind=image&image=${img.id}`}
                    alt={img.text || kind}
                    className={cn("w-full bg-bg-raised object-cover", kind === "thumbnail" ? "aspect-video" : "aspect-[9/16]")}
                    loading="lazy"
                  />
                  <figcaption className="flex items-center justify-between gap-2 bg-bg-raised px-2.5 py-2 text-xs">
                    <span className="text-text-dim" title={img.notes.join("\n")}>
                      {img.score != null ? `Score ${img.score}` : img.text === "Uploaded by you" ? "Yours" : ""}
                    </span>
                    {img.chosen ? (
                      <span className="inline-flex items-center gap-1 font-medium text-accent-cyan">
                        <Star size={12} /> Using this
                      </span>
                    ) : (
                      p.editable && (
                        <button type="button" disabled={pending} onClick={() => run(() => chooseImageAction(p.id, img.id), "Picked.")} className="font-medium text-text hover:text-accent-cyan">
                          Use this
                        </button>
                      )
                    )}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        );
      })}
      {p.editable && (
        <div className="flex flex-wrap items-start gap-4">
          <RedoBox id={p.id} part="thumbnails" disabled={!p.editable} />
          <div className="flex items-center gap-2">
            <select value={uploadKind} onChange={(e) => setUploadKind(e.target.value as "thumbnail" | "cover")} className={cn(inputClass, "w-auto py-1.5")}>
              <option value="thumbnail">My own thumbnail</option>
              {p.instagram && <option value="cover">My own cover</option>}
            </select>
            <button type="button" onClick={() => upload.current?.click()} className="inline-flex items-center gap-1.5 text-sm text-text-dim hover:text-text">
              <ImagePlus size={14} /> Upload
            </button>
            <input
              ref={upload}
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const data = await shrink(f, 1920);
                run(() => addImageAction(p.id, uploadKind, data), "Added and picked.");
              }}
            />
          </div>
        </div>
      )}
      <Msg msg={msg} />
    </Section>
  );
}

// ------------------------------------------------------------------ YouTube

export function YouTubeSection(p: { id: string; editable: boolean; content: PackageContent["youtube"]; review?: PackageReview; short: boolean }) {
  const [v, setV] = useState(p.content);
  const [tags, setTags] = useState(p.content.tags.join(", "));
  const { pending, msg, run } = useAction();
  const dirty = JSON.stringify(v) !== JSON.stringify(p.content) || tags !== p.content.tags.join(", ");
  const save = () =>
    run(
      () => editAction(p.id, { youtube: { ...v, tags: tags.split(",").map((t) => t.trim()).filter(Boolean) } }),
      "Saved. YouTube gets the new text when you publish.",
    );
  return (
    <Section title="YouTube" review={p.review}>
      <div className="space-y-2">
        <p className="text-sm font-medium">Title options</p>
        <div className="space-y-1.5">
          {p.content.titles.map((t, i) => (
            <label key={i} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border p-2.5 text-sm", v.title === t.title ? "border-accent-cyan/50 bg-accent-cyan/5" : "border-border")}>
              <input type="radio" name="yt-title" disabled={!p.editable} checked={v.title === t.title} onChange={() => setV({ ...v, title: t.title })} className="mt-1" />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{t.title}</span>
                <span className="block text-xs text-text-dim">
                  {t.score}/100 · {t.why}
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>
      <label className="block space-y-1.5">
        <span className="flex items-center justify-between text-sm font-medium">
          Title <span className="text-xs font-normal text-text-faint">{v.title.length}/100</span>
        </span>
        <input value={v.title} disabled={!p.editable} onChange={(e) => setV({ ...v, title: e.target.value })} className={inputClass} maxLength={100} />
      </label>
      <label className="block space-y-1.5">
        <span className="flex items-center justify-between text-sm font-medium">
          Description <CopyBtn text={v.description} />
        </span>
        <textarea value={v.description} disabled={!p.editable} onChange={(e) => setV({ ...v, description: e.target.value })} rows={12} className={cn(inputClass, "font-mono text-[13px]")} />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Tags (comma separated)</span>
        <textarea value={tags} disabled={!p.editable} onChange={(e) => setTags(e.target.value)} rows={2} className={inputClass} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Hashtags</span>
          <input value={v.hashtags.join(" ")} disabled={!p.editable} onChange={(e) => setV({ ...v, hashtags: e.target.value.split(/\s+/).filter(Boolean) })} className={inputClass} />
        </label>
        {!p.short && v.chapters.length > 0 && (
          <div className="space-y-1.5 text-sm">
            <span className="font-medium">Chapters</span>
            <ul className="text-text-dim">
              {v.chapters.map((c, i) => (
                <li key={i}>
                  <span className="font-mono text-xs">{`${Math.floor(c.at / 60)}:${String(Math.round(c.at % 60)).padStart(2, "0")}`}</span> {c.label}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <label className="block space-y-1.5">
        <span className="flex items-center justify-between text-sm font-medium">
          Pinned comment <CopyBtn text={v.pinnedComment} />
        </span>
        <textarea value={v.pinnedComment} disabled={!p.editable} onChange={(e) => setV({ ...v, pinnedComment: e.target.value })} rows={3} className={inputClass} />
        <span className="text-xs text-text-faint">Post and pin this yourself after publishing (YouTube doesn&apos;t let apps pin comments).</span>
      </label>
      {p.editable && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <RedoBox id={p.id} part="youtube" disabled={!p.editable} />
          <button type="button" disabled={!dirty || pending} onClick={save} className="rounded-lg bg-accent-cyan px-3.5 py-2 text-sm font-medium text-bg disabled:opacity-40">
            {pending ? "Saving…" : "Save changes"}
          </button>
        </div>
      )}
      <Msg msg={msg} />
    </Section>
  );
}

// ------------------------------------------------------------------ Instagram

export function InstagramSection(p: { id: string; editable: boolean; content: PackageContent["instagram"]; review?: PackageReview }) {
  const [v, setV] = useState(p.content);
  const { pending, msg, run } = useAction();
  const dirty = JSON.stringify(v) !== JSON.stringify(p.content);
  return (
    <Section title="Instagram" review={p.review}>
      <label className="block space-y-1.5">
        <span className="flex items-center justify-between text-sm font-medium">
          Caption <CopyBtn text={`${v.caption}\n\n${v.hashtags.join(" ")}`} />
        </span>
        <textarea value={v.caption} disabled={!p.editable} onChange={(e) => setV({ ...v, caption: e.target.value })} rows={8} className={inputClass} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Hashtags</span>
          <textarea value={v.hashtags.join(" ")} disabled={!p.editable} onChange={(e) => setV({ ...v, hashtags: e.target.value.split(/\s+/).filter(Boolean) })} rows={3} className={inputClass} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Cover text</span>
          <input value={v.coverText} disabled={!p.editable} onChange={(e) => setV({ ...v, coverText: e.target.value })} className={inputClass} />
        </label>
      </div>
      {p.editable && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <RedoBox id={p.id} part="instagram" disabled={!p.editable} />
          <button type="button" disabled={!dirty || pending} onClick={() => run(() => editAction(p.id, { instagram: v }), "Saved.")} className="rounded-lg bg-accent-cyan px-3.5 py-2 text-sm font-medium text-bg disabled:opacity-40">
            {pending ? "Saving…" : "Save changes"}
          </button>
        </div>
      )}
      <Msg msg={msg} />
    </Section>
  );
}

// ------------------------------------------------------------------ Resources

export function ResourcesSection(p: { id: string; editable: boolean; resources: PackageResource[]; review?: PackageReview }) {
  const [list, setList] = useState(p.resources);
  const { pending, msg, run } = useAction();
  const dirty = JSON.stringify(list) !== JSON.stringify(p.resources);
  const set = (i: number, patch: Partial<PackageResource>) => setList(list.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <Section title="Resources (what viewers get)" review={p.review}>
      {list.length === 0 && <p className="text-sm text-text-dim">The video doesn&apos;t ask viewers to comment a word, so there&apos;s no resource to send.</p>}
      {list.map((r, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge border border-accent-cyan/30 bg-accent-cyan/10 text-accent-cyan">Comment {r.keyword}</span>
            <span className="text-xs text-text-faint">{r.kind}</span>
            <span className="ml-auto">
              <CopyBtn text={r.content} />
            </span>
          </div>
          <input value={r.name} disabled={!p.editable} onChange={(e) => set(i, { name: e.target.value })} className={cn(inputClass, "font-medium")} />
          <textarea value={r.content} disabled={!p.editable} onChange={(e) => set(i, { content: e.target.value })} rows={14} className={cn(inputClass, "font-mono text-[13px]")} />
          <input value={r.link ?? ""} disabled={!p.editable} onChange={(e) => set(i, { link: e.target.value || null })} placeholder="Extra link (optional)" className={inputClass} />
        </div>
      ))}
      {p.editable && list.length > 0 && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <RedoBox id={p.id} part="resources" disabled={!p.editable} />
          <button type="button" disabled={!dirty || pending} onClick={() => run(() => editAction(p.id, { resources: list }), "Saved.")} className="rounded-lg bg-accent-cyan px-3.5 py-2 text-sm font-medium text-bg disabled:opacity-40">
            {pending ? "Saving…" : "Save changes"}
          </button>
        </div>
      )}
      <Msg msg={msg} />
    </Section>
  );
}
