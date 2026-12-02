"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { setVideoBot } from "@/lib/actions/videos";
import { ignoreNeed, restoreNeed } from "@/lib/actions/mission";
import { SendProgress } from "@/app/(app)/comment-bot/send-progress";
import type { IgnoredNeed, NeedItem } from "@/lib/mission";

/** While a fix is running, the page doesn't auto-refresh (so its progress list doesn't vanish mid-way). */
let busy = 0;
function useBusy(active: boolean) {
  useEffect(() => {
    if (!active) return;
    busy++;
    return () => {
      busy--;
    };
  }, [active]);
}

export function MissionRefresh({ intervalMs = 30_000 }: { intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (!busy && document.visibilityState === "visible") router.refresh();
    }, intervalMs);
    return () => clearInterval(id);
  }, [router, intervalMs]);
  return null;
}

const BUTTON = "rounded-lg bg-accent-cyan text-bg font-medium text-sm px-3.5 py-2 whitespace-nowrap disabled:opacity-50";

/** One "needs you" item with its one-tap fix. */
export function NeedCard({ item }: { item: NeedItem }) {
  const router = useRouter();
  const action = item.action;
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [botOn, setBotOn] = useState(action?.kind === "bot-on-and-reply" ? action.botOn : true);
  const [error, setError] = useState<string | null>(null);
  useBusy(open || pending);

  function turnOn(videoId: string, then: () => void) {
    setError(null);
    start(async () => {
      const r = await setVideoBot(videoId, true);
      if (r.error) setError(r.error);
      else then();
    });
  }

  let control: React.ReactNode = null;
  if (action?.kind === "link") {
    control = (
      <Link href={action.href} className={BUTTON}>
        {action.label}
      </Link>
    );
  } else if (action?.kind === "bot-on") {
    control = (
      <button className={BUTTON} disabled={pending} onClick={() => turnOn(action.videoId, () => router.refresh())}>
        {pending ? "Turning on…" : "Turn bot on"}
      </button>
    );
  } else if (action && !open) {
    control = (
      <button className={BUTTON} onClick={() => setOpen(true)}>
        {action.kind === "retry-comments" ? "Retry" : botOn ? "Reply now" : "Turn on & reply"}
      </button>
    );
  } else if (action && open) {
    control = (
      <button className="rounded-lg border border-border px-3 py-2 text-sm text-text-dim" onClick={() => {
          setOpen(false);
          router.refresh();
        }}>
        Done
      </button>
    );
  }

  return (
    <div className={`panel p-4 space-y-3 border-l-4 ${item.level === "red" ? "border-l-status-danger" : "border-l-status-warning"}`}>
      <div className="flex items-start gap-3">
        <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${item.level === "red" ? "bg-status-danger" : "bg-status-warning"}`} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{item.title}</p>
          {item.detail && <p className="mt-0.5 text-xs text-text-dim break-words">{item.detail}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center">
          {control}
          <IgnoreMenu id={item.id} />
        </div>
      </div>
      {error && <p className="text-xs text-status-danger">{error}</p>}
      {open && action?.kind === "bot-on-and-reply" && !botOn && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-bg-raised/60 p-3 text-sm">
          <span className="flex-1 text-text-dim">First turn this video&apos;s bot on, then send the replies.</span>
          <button className={BUTTON} disabled={pending} onClick={() => turnOn(action.videoId, () => setBotOn(true))}>
            {pending ? "Turning on…" : "Turn bot on"}
          </button>
        </div>
      )}
      {open && (action?.kind === "retry-comments" || (action?.kind === "bot-on-and-reply" && botOn)) && (
        <SendProgress items={action.items} label={`Send ${action.items.length} repl${action.items.length === 1 ? "y" : "ies"}`} />
      )}
    </div>
  );
}

/** "Ignore" with a choice: 1 day, 7 days or for good. */
function IgnoreMenu({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  useBusy(open || pending);
  const choose = (days: number | null) =>
    start(async () => {
      await ignoreNeed(id, days);
      setOpen(false);
      router.refresh();
    });
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={pending}
        aria-expanded={open}
        className="rounded-lg border border-border px-3 py-2 text-sm text-text-dim hover:text-text disabled:opacity-50"
      >
        {pending ? "…" : "Ignore"}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-20 mt-1 w-44 overflow-hidden rounded-lg border border-border bg-bg-panel shadow-xl">
          {[
            { label: "For 1 day", days: 1 },
            { label: "For 7 days", days: 7 },
            { label: "For good", days: null },
          ].map((o) => (
            <button key={o.label} role="menuitem" type="button" onClick={() => choose(o.days)} className="block w-full px-3 py-2.5 text-left text-sm hover:bg-bg-raised">
              {o.label}
            </button>
          ))}
          <p className="border-t border-border-subtle px-3 py-2 text-[11px] text-text-faint">Comes back if something new happens.</p>
        </div>
      )}
    </div>
  );
}

/** An ignored item, shown under "Ignored", with Restore. */
export function IgnoredRow({ item }: { item: IgnoredNeed }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-3 p-3 text-sm">
      <span className={`h-2 w-2 shrink-0 rounded-full ${item.level === "red" ? "bg-status-danger" : "bg-status-warning"}`} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-text-dim">{item.title}</span>
        <span className="block text-xs text-text-faint">{item.until ? `Snoozed until ${new Date(item.until).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : "Ignored for good"}</span>
      </span>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            await restoreNeed(item.id);
            router.refresh();
          })
        }
        className="rounded-lg border border-border px-3 py-1.5 text-xs text-text-dim hover:text-text disabled:opacity-50"
      >
        {pending ? "…" : "Restore"}
      </button>
    </div>
  );
}
