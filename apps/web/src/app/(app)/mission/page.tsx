import Link from "next/link";
import { ago, getMissionData, type Light } from "@/lib/mission";
import { CollapsibleSection } from "@/components/collapsible-section";
import { IgnoredRow, MissionRefresh, NeedCard } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mission Control" };

const fmt = new Intl.NumberFormat("en");

const LIGHT: Record<Light, { dot: string; label: string }> = {
  green: { dot: "bg-status-success", label: "Working" },
  amber: { dot: "bg-status-warning", label: "Check" },
  red: { dot: "bg-status-danger", label: "Problem" },
  grey: { dot: "bg-text-faint", label: "Idle" },
};

function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "good" | "bad" }) {
  return (
    <div className="panel p-4 min-w-0">
      <p className="text-xs text-text-dim">{label}</p>
      <p className="mt-0.5 text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className={`text-xs tabular-nums ${tone === "good" ? "text-status-success" : tone === "bad" ? "text-status-danger" : "text-text-dim"}`}>{sub}</p>}
    </div>
  );
}

function change(n: number | null | undefined): { sub?: string; tone?: "good" | "bad" } {
  if (n === null || n === undefined) return {};
  return { sub: `${n >= 0 ? "+" : ""}${fmt.format(n)} this week`, tone: n > 0 ? "good" : n < 0 ? "bad" : undefined };
}

export default async function MissionControlPage() {
  const data = await getMissionData();
  const { needs, ignored, glance, automations, feed } = data;
  const red = needs.filter((n) => n.level === "red").length;

  return (
    <div className="p-4 sm:p-6 space-y-8 max-w-5xl">
      <MissionRefresh />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Mission Control</h1>
          <p className="text-sm text-text-dim">What needs you, what your automations are doing, and how the channel is going.</p>
        </div>
        <p className="text-xs text-text-faint">Updated {new Date(data.generatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · refreshes every 30 s</p>
      </div>

      <CollapsibleSection
        id="needs"
        title="Needs you"
        badge={needs.length > 0 ? <span className={red ? "text-status-danger" : "text-status-warning"}>· {needs.length}</span> : <span className="text-status-success">· all clear</span>}
      >
        {needs.length === 0 ? (
          <div className="panel p-5 flex items-center gap-3 border-status-success/30 bg-status-success/5">
            <span className="text-2xl" aria-hidden>
              ✅
            </span>
            <div>
              <p className="font-medium">All clear</p>
              <p className="text-sm text-text-dim">Nothing needs you right now. The automations are handling it.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {needs.map((n) => (
              <NeedCard key={n.id} item={n} />
            ))}
          </div>
        )}
        {ignored.length > 0 && (
          <details className="mt-3 panel overflow-hidden">
            <summary className="cursor-pointer px-4 py-3 text-sm text-text-dim hover:text-text">
              Ignored ({ignored.length})
            </summary>
            <div className="divide-y divide-border-subtle border-t border-border-subtle">
              {ignored.map((n) => (
                <IgnoredRow key={n.id} item={n} />
              ))}
            </div>
          </details>
        )}
      </CollapsibleSection>

      <CollapsibleSection id="glance" title="Today at a glance">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Tile label="YouTube subscribers" value={glance.youtube?.followers != null ? fmt.format(glance.youtube.followers) : "—"} {...change(glance.youtube?.followersChange7d)} />
          <Tile label="Instagram followers" value={glance.instagram?.followers != null ? fmt.format(glance.instagram.followers) : "—"} {...change(glance.instagram?.followersChange7d)} />
          <Tile
            label="Bot replies (24 h)"
            value={fmt.format(glance.replied24h)}
            sub={glance.failed24h ? `${glance.failed24h} failed` : "none failed"}
            tone={glance.failed24h ? "bad" : undefined}
          />
          <Tile label="Comments seen (24 h)" value={fmt.format(glance.seen24h)} />
          <Tile label="New videos (7 days)" value={fmt.format(glance.newVideos7d)} />
          <Tile label="Website visits" value={fmt.format(glance.siteVisits)} sub="all time, video pages" />
        </div>
      </CollapsibleSection>

      <CollapsibleSection id="automations" title="Your automations">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {automations.map((a) => (
            <Link key={a.id} href={a.href} className="panel p-4 space-y-1.5 hover:border-accent-cyan/40 transition">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{a.name}</p>
                <span className="flex items-center gap-1.5 text-xs text-text-dim">
                  <span className={`h-2.5 w-2.5 rounded-full ${LIGHT[a.light].dot} ${a.light === "green" ? "animate-pulse" : ""}`} aria-hidden />
                  {LIGHT[a.light].label}
                </span>
              </div>
              <p className="text-sm">{a.status}</p>
              {a.detail && <p className="text-xs text-text-dim break-words">{a.detail}</p>}
            </Link>
          ))}
        </div>
      </CollapsibleSection>

      <CollapsibleSection id="feed" title="Activity" badge={<span className="text-text-faint font-normal normal-case">· {feed.length}</span>}>
        {feed.length === 0 ? (
          <p className="panel p-5 text-sm text-text-dim">Nothing yet. Replies, new videos, Studio steps and Hermes changes will show here.</p>
        ) : (
          <ol className="panel divide-y divide-border-subtle overflow-hidden">
            {feed.map((f, i) => {
              const row = (
                <div className="flex items-start gap-3 p-3 text-sm">
                  <span className="shrink-0" aria-hidden>
                    {f.icon}
                  </span>
                  <span className={`min-w-0 flex-1 break-words ${f.level === "error" ? "text-status-danger" : f.level === "warn" ? "text-status-warning" : ""}`}>{f.text}</span>
                  <span className="shrink-0 text-xs text-text-faint whitespace-nowrap">{ago(f.at)}</span>
                </div>
              );
              return <li key={`${f.at}-${i}`}>{f.href ? <Link href={f.href} className="block hover:bg-bg-raised/50">{row}</Link> : row}</li>;
            })}
          </ol>
        )}
      </CollapsibleSection>
    </div>
  );
}
