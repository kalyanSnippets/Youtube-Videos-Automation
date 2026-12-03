"use client";

import { Fragment, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Copy, FileText, Pencil, RefreshCw, Sparkles, Tv } from "lucide-react";
import type { ScriptFormat, ScriptLanguage, StoredScriptPart } from "@yaos/agents";
import type { ReferenceStudy, ScriptResearch, VideoType } from "@yaos/agent-schemas";
import { approveScriptVersionAction, rewritePartAction, writeScriptAction } from "@/lib/actions/script-writer";

// Kept here (not imported from @yaos/agents) so this client file doesn't pull in server code.
const FORMATS: { id: ScriptFormat; label: string; hint: string }[] = [
  { id: "LONG", label: "Long YouTube video", hint: "8–10 minutes" },
  { id: "SHORT", label: "YouTube Short", hint: "35–55 seconds" },
  { id: "REEL", label: "Instagram Reel", hint: "35–55 seconds" },
];
const LANGUAGES: { id: ScriptLanguage; label: string; hint: string }[] = [
  { id: "en", label: "English", hint: "Simple spoken English" },
  { id: "te-en", label: "Telugu + English mix", hint: "Written in English letters" },
  { id: "te", label: "Telugu", hint: "Telugu script, tech words in English" },
];
const VIDEO_TYPES: { id: VideoType | "AUTO"; label: string; hint: string }[] = [
  { id: "AUTO", label: "Let Hermes pick", hint: "Best type for this idea" },
  { id: "TUTORIAL", label: "Tutorial", hint: "Step by step, every click" },
  { id: "TEST", label: "Honest test", hint: "Experiment, real results" },
  { id: "NEWS", label: "News / update", hint: "What changed, why it matters" },
  { id: "COMPARISON", label: "Comparison", hint: "Same task, round by round" },
  { id: "EXPLAINER", label: "Explainer", hint: "From zero, with an analogy" },
  { id: "LIST", label: "List", hint: "Tools or tips, best last" },
  { id: "GITHUB", label: "GitHub Goldmine", hint: "1, 3 or 5 repos to discover" },
  { id: "CHALLENGE", label: "Build challenge", hint: "Goal, progress, result" },
];
const typeLabel = (t: VideoType) => VIDEO_TYPES.find((x) => x.id === t)?.label ?? t;
const formatLabel = (f: ScriptFormat) => FORMATS.find((x) => x.id === f)?.label ?? f;
const languageLabel = (l: ScriptLanguage) => LANGUAGES.find((x) => x.id === l)?.label ?? l;

const KIND_STYLE: Record<string, string> = {
  HOOK: "bg-accent-cyan/15 text-accent-cyan",
  MIDDLE_HOOK: "bg-accent-cyan/15 text-accent-cyan",
  CTA: "bg-status-success/15 text-status-success",
  END_CTA: "bg-status-success/15 text-status-success",
};

export interface ScriptVersionView {
  id: string;
  version: number;
  status: string;
  format: ScriptFormat;
  language: ScriptLanguage;
  title: string;
  keyword: string | null;
  study: ReferenceStudy | null;
  videoType: VideoType | null;
  research: (ScriptResearch & { model?: string }) | null;
  concept: { topic: string; audience: string; value: string; angle: string } | null;
  cueSheet: string[];
  production: string[];
  resources: { label: string; detail: string }[];
  references: { title: string; url: string; creator: string }[];
  parts: StoredScriptPart[];
  words: number;
  seconds: number;
  model: string | null;
  change: string | null;
  createdAt: string;
}

function Choice<T extends string>({ options, value, onChange, cols = "sm:grid-cols-3" }: { options: { id: T; label: string; hint: string }[]; value: T; onChange: (v: T) => void; cols?: string }) {
  return (
    <div className={`grid grid-cols-1 gap-2 ${cols}`}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={`rounded-xl border p-3 text-left transition ${value === o.id ? "border-accent-cyan bg-accent-cyan/10" : "border-border hover:border-text-faint"}`}
        >
          <span className="block text-sm font-semibold">{o.label}</span>
          <span className="block text-xs text-text-faint">{o.hint}</span>
        </button>
      ))}
    </div>
  );
}

/** Format, language, optional notes, and "Write my script" / "Write it again". */
export function ScriptSetup({
  projectId,
  busy,
  hasScript,
  defaultFormat,
  defaultLanguage,
  defaultVideoType,
}: {
  projectId: string;
  busy: boolean;
  hasScript: boolean;
  defaultFormat: ScriptFormat;
  defaultLanguage: ScriptLanguage;
  defaultVideoType: VideoType | "AUTO";
}) {
  const [open, setOpen] = useState(!hasScript);
  const [format, setFormat] = useState<ScriptFormat>(defaultFormat);
  const [language, setLanguage] = useState<ScriptLanguage>(defaultLanguage);
  const [videoType, setVideoType] = useState<VideoType | "AUTO">(defaultVideoType);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  if (!open) {
    return (
      <div className="flex flex-wrap justify-end">
        <button
          type="button"
          disabled={busy}
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm text-text-dim hover:text-text disabled:opacity-50"
        >
          <RefreshCw size={14} /> Write it again
        </button>
      </div>
    );
  }

  return (
    <div className="panel space-y-4 p-5">
      <div className="space-y-2">
        <p className="text-sm font-semibold">What are we making?</p>
        <Choice options={FORMATS} value={format} onChange={setFormat} />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">What type of video?</p>
        <p className="text-xs text-text-faint">Each type tells its story differently.{hasScript ? " Hermes's last pick is selected; change it if you like." : ""}</p>
        <Choice options={VIDEO_TYPES} value={videoType} onChange={setVideoType} cols="sm:grid-cols-3" />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">Which language?</p>
        <Choice options={LANGUAGES} value={language} onChange={setLanguage} />
      </div>
      <div className="space-y-2">
        <label htmlFor="script-notes" className="text-sm font-semibold">
          Anything Hermes should know? <span className="font-normal text-text-faint">(optional)</span>
        </label>
        <textarea
          id="script-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder={hasScript ? "e.g. Make the hook more shocking, add a funny example, shorter intro…" : "e.g. Show my own Notion setup, mention the free prompt pack…"}
          className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm"
        />
      </div>
      {error && <p className="text-sm text-status-danger">{error}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {hasScript && (
          <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-border px-4 py-2 text-sm text-text-dim hover:text-text">
            Cancel
          </button>
        )}
        <button
          type="button"
          disabled={busy || pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await writeScriptAction(projectId, { format, language, videoType, notes });
              if (!r.ok) return setError(r.error);
              setNotes("");
              if (hasScript) setOpen(false);
              router.refresh();
            })
          }
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent-cyan px-4 py-2 text-sm font-semibold text-bg transition hover:brightness-110 disabled:opacity-60"
        >
          <Sparkles size={15} /> {pending ? "Starting…" : busy ? "Writing…" : hasScript ? "Write it again" : "Write my script"}
        </button>
      </div>
    </div>
  );
}

/** Spoken words in normal text, [cues] dimmed and in italics (they aren't read out). */
function Spoken({ text, big = false }: { text: string; big?: boolean }) {
  const pieces = text.split(/(\[[^\]]*\])/g);
  return (
    <p className={`whitespace-pre-wrap ${big ? "text-xl leading-relaxed sm:text-2xl" : "text-[15px] leading-relaxed"}`}>
      {pieces.map((p, i) =>
        /^\[[^\]]*\]$/.test(p) ? (
          <span key={i} className="text-sm italic text-accent-cyan/80">
            {p}
          </span>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </p>
  );
}

function time(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m}m ${s}s` : `${m} min`;
}

export function ScriptView({
  projectId,
  busy,
  script,
  versions,
  approvedVersion,
}: {
  projectId: string;
  busy: boolean;
  script: ScriptVersionView;
  versions: { version: number; status: string; label: string }[];
  approvedVersion: number | null;
}) {
  const [mode, setMode] = useState<"parts" | "teleprompter">("parts");
  const [copied, setCopied] = useState(false);
  const isLatest = versions[0]?.version === script.version;
  const approved = script.status === "APPROVED";

  const plain = script.parts.map((p) => p.text.trim()).join("\n\n");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs uppercase tracking-wide text-text-faint">
            Version {script.version}
            {!isLatest && " (older)"} · {formatLabel(script.format)}
            {script.videoType ? ` · ${typeLabel(script.videoType)}` : ""} · {languageLabel(script.language)}
          </p>
          <p className="font-semibold">{script.title}</p>
          <p className="text-xs text-text-faint">
            ~{script.words} words · ~{time(script.seconds)} to read{script.keyword ? ` · comment keyword ${script.keyword}` : ""}
            {script.model ? ` · made by ${script.model}` : ""}
          </p>
          {script.change && <p className="text-xs text-text-dim">{script.change}</p>}
        </div>
        <div className="flex gap-2">
          <div className="inline-flex rounded-lg border border-border p-0.5 text-sm">
            <button type="button" onClick={() => setMode("parts")} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 ${mode === "parts" ? "bg-bg-raised text-text" : "text-text-dim"}`}>
              <FileText size={14} /> Parts
            </button>
            <button type="button" onClick={() => setMode("teleprompter")} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 ${mode === "teleprompter" ? "bg-bg-raised text-text" : "text-text-dim"}`}>
              <Tv size={14} /> Teleprompter
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(plain).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm text-text-dim hover:text-text"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {versions.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-text-faint">Versions:</span>
          {versions.map((v) => (
            <Link
              key={v.version}
              href={`/projects/${projectId}/script?v=${v.version}`}
              scroll={false}
              className={`rounded-full border px-2.5 py-1 ${v.version === script.version ? "border-accent-cyan text-accent-cyan" : "border-border text-text-dim hover:text-text"}`}
              title={v.label}
            >
              v{v.version}
              {v.status === "APPROVED" ? " ✓" : ""}
            </Link>
          ))}
        </div>
      )}

      {script.research && <Facts research={script.research} />}
      {script.concept && (script.concept.topic || script.concept.value) && (
        <Panel title="Video concept">
          <dl className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["Topic", script.concept.topic],
                ["Who it's for", script.concept.audience],
                ["What they get", script.concept.value],
                ["Angle", script.concept.angle],
              ] as const
            )
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs uppercase tracking-wide text-text-faint">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
        </Panel>
      )}
      {script.study && <Study study={script.study} references={script.references} />}
      {script.cueSheet.length > 0 && (
        <Panel title="Freestyle cue sheet" hint="Key talking points, to record naturally" startOpen>
          <ol className="ml-5 list-decimal space-y-1">
            {script.cueSheet.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ol>
        </Panel>
      )}

      {mode === "teleprompter" ? (
        <div className="panel space-y-6 p-6 sm:p-10">
          {script.parts.map((p) => (
            <Spoken key={p.id} text={p.text} big />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {script.parts.map((p) => (
            <PartCard key={p.id} projectId={projectId} script={script} part={p} busy={busy} />
          ))}
        </div>
      )}

      {script.production.length > 0 && (
        <Panel title="Production notes" hint="How to film and edit it">
          <ul className="ml-5 list-disc space-y-1 text-text-dim">
            {script.production.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </Panel>
      )}
      {script.resources.length > 0 && (
        <Panel title="Viewer resources" hint="What viewers can get">
          <ul className="space-y-1.5">
            {script.resources.map((r, i) => (
              <li key={i}>
                <span className="font-semibold">{r.label}</span>
                {r.detail && <span className="text-text-dim"> · {r.detail}</span>}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Approve projectId={projectId} script={script} approved={approved} approvedVersion={approvedVersion} />
    </div>
  );
}

function Panel({ title, hint, startOpen = false, children }: { title: string; hint?: string; startOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <div className="panel p-4">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-2 text-left">
        <span className="text-sm font-semibold">
          {title} {hint && <span className="font-normal text-text-faint">({hint})</span>}
        </span>
        <ChevronDown size={16} className={`shrink-0 text-text-faint transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="mt-3 text-sm">{children}</div>}
    </div>
  );
}

function Facts({ research }: { research: NonNullable<ScriptVersionView["research"]> }) {
  const [open, setOpen] = useState(false);
  const verified = research.facts.filter((f) => f.status === "VERIFIED").length;
  return (
    <div className="panel p-4">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-2 text-left">
        <span className="text-sm font-semibold">
          Facts Hermes checked <span className="font-normal text-text-faint">({verified} of {research.facts.length} confirmed)</span>
        </span>
        <ChevronDown size={16} className={`text-text-faint transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-3 space-y-3 text-sm">
          <p className="text-text-dim">{research.summary}</p>
          {research.videoTypeWhy && (
            <p>
              <span className="font-semibold">Video type: </span>
              {typeLabel(research.videoType)}. {research.videoTypeWhy}
            </p>
          )}
          <ul className="space-y-1.5">
            {research.facts.map((f, i) => (
              <li key={i} className="flex gap-2">
                <span className={`mt-0.5 h-fit shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${f.status === "VERIFIED" ? "bg-status-success/15 text-status-success" : f.status === "CLAIM" ? "bg-accent-cyan/15 text-accent-cyan" : "bg-bg-raised text-text-faint"}`}>
                  {f.status === "VERIFIED" ? "CHECKED" : f.status === "CLAIM" ? "DEV CLAIM" : "UNSURE"}
                </span>
                <span className="min-w-0">
                  {f.fact}
                  {/^https?:\/\//.test(f.source) && (
                    <>
                      {" "}
                      <a href={f.source} target="_blank" rel="noreferrer" className="break-all text-xs text-accent-cyan hover:underline">
                        source
                      </a>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {research.steps.length > 0 && (
            <div>
              <p className="font-semibold">The steps the script walks through:</p>
              <ol className="ml-5 list-decimal text-text-dim">
                {research.steps.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ol>
            </div>
          )}
          {research.avoid.length > 0 && (
            <div>
              <p className="font-semibold">Kept out of the script (outdated or not confirmed):</p>
              <ul className="ml-5 list-disc text-text-dim">
                {research.avoid.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </div>
          )}
          {research.model && <p className="text-xs text-text-faint">Checked by {research.model}</p>}
        </div>
      )}
    </div>
  );
}

function Study({ study, references }: { study: ReferenceStudy; references: ScriptVersionView["references"] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="panel p-4">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-2 text-left">
        <span className="text-sm font-semibold">What Hermes learned from the reference videos</span>
        <ChevronDown size={16} className={`text-text-faint transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-3 space-y-3 text-sm">
          {study.story && (
            <p>
              <span className="font-semibold">Story: </span>
              {study.story}
            </p>
          )}
          <p>
            <span className="font-semibold">Hook: </span>
            {study.hook}
          </p>
          <p>
            <span className="font-semibold">Middle hook: </span>
            {study.middleHook}
          </p>
          <p>
            <span className="font-semibold">CTA: </span>
            {study.cta}
          </p>
          <div>
            <p className="font-semibold">Keeping people watching:</p>
            <ul className="ml-5 list-disc text-text-dim">
              {study.retention.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
          {references.length > 0 && (
            <div className="text-xs text-text-faint">
              Studied:{" "}
              {references.map((r, i) => (
                <Fragment key={r.url}>
                  {i > 0 && " · "}
                  <a href={r.url} target="_blank" rel="noreferrer" className="hover:text-accent-cyan hover:underline">
                    {r.title} ({r.creator})
                  </a>
                </Fragment>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PartCard({ projectId, script, part, busy }: { projectId: string; script: ScriptVersionView; part: StoredScriptPart; busy: boolean }) {
  const [editing, setEditing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  return (
    <div className="panel space-y-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${KIND_STYLE[part.kind] ?? "bg-bg-raised text-text-dim"}`}>{part.label}</span>
            {part.seconds ? <span className="text-xs text-text-faint">~{time(part.seconds)}</span> : null}
          </div>
          {part.purpose && <p className="mt-1 text-xs text-text-faint">{part.purpose}</p>}
        </div>
        {!editing && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs text-text-dim hover:text-text disabled:opacity-50"
          >
            <Pencil size={12} /> Change this part
          </button>
        )}
      </div>
      <Spoken text={part.text} />
      {part.visual && (
        <p className="rounded-lg bg-bg-raised px-3 py-2 text-xs text-text-dim">
          <span className="font-semibold text-text-faint">On screen: </span>
          {part.visual}
        </p>
      )}
      {editing && (
        <div className="space-y-2 border-t border-border pt-3">
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={2}
            autoFocus
            placeholder="What should change? e.g. More energy, add a real-life example, make it shorter, funnier…"
            className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm"
          />
          {error && <p className="text-sm text-status-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(false)} className="rounded-lg border border-border px-3 py-1.5 text-sm text-text-dim hover:text-text">
              Cancel
            </button>
            <button
              type="button"
              disabled={pending || busy}
              onClick={() =>
                start(async () => {
                  setError(null);
                  const r = await rewritePartAction(projectId, { fromScriptId: script.id, partId: part.id, format: script.format, language: script.language, feedback });
                  if (!r.ok) return setError(r.error);
                  setEditing(false);
                  setFeedback("");
                  router.push(`/projects/${projectId}/script`, { scroll: false });
                  router.refresh();
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent-cyan px-3 py-1.5 text-sm font-semibold text-bg disabled:opacity-60"
            >
              <Sparkles size={14} /> {pending ? "Starting…" : "Rewrite this part"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Approve({ projectId, script, approved, approvedVersion }: { projectId: string; script: ScriptVersionView; approved: boolean; approvedVersion: number | null }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  if (approved) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-status-success/40 bg-status-success/10 p-4">
        <Check size={18} className="text-status-success" />
        <p className="min-w-0 flex-1 text-sm">
          <span className="font-semibold text-status-success">Script approved (v{script.version}). </span>
          Step 3 is the next one we build together.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center">
      <p className="min-w-0 flex-1 text-sm text-text-dim">
        Happy with it? Approve this version to finish Step 2.
        {approvedVersion != null && ` (v${approvedVersion} is approved right now.)`}
      </p>
      {error && <p className="text-sm text-status-danger">{error}</p>}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await approveScriptVersionAction(projectId, script.id);
            if (!r.ok) return setError(r.error);
            router.refresh();
          })
        }
        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-status-success px-4 py-2 text-sm font-semibold text-bg disabled:opacity-60"
      >
        <Check size={15} /> {pending ? "Approving…" : `Approve v${script.version}`}
      </button>
    </div>
  );
}
