import type { Metadata, Viewport } from "next";
import { getPublicResources, getPublicSettings, getPublicStats, getPublicVideos, type PublicStats, type PublicVideoCard } from "@/lib/public-data";
import { FollowCta } from "@/components/public/follow-cta";
import { PublicFooter, PublicHeader, PublicShell } from "@/components/public/site-chrome";
import { ChannelBrowser } from "@/components/public/channel-browser";
import type { GridItem } from "@/components/public/resource-grid";
import { NewsletterForm } from "@/components/public/newsletter-form";
import { ChannelTimeline, type TimelineVideo } from "@/components/public/channel-timeline";
import { descriptionSummary, formatDate, formatDuration, videoDetailParts } from "@/lib/video-details";

export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#f9f4ee" };

export async function generateMetadata(): Promise<Metadata> {
  const s = await getPublicSettings().catch(() => null);
  return { title: s ? `${s.siteName} · Free AI prompts and resources` : "Free AI prompts and resources", description: s?.tagline };
}

function toItem(v: PublicVideoCard): GridItem {
  return {
    href: `/v/${v.slug}`,
    title: v.title,
    summary: descriptionSummary(v.description),
    keywords: v.keyword && v.hasContent ? [v.keyword.split(",")[0]!.trim()] : [],
    thumbnail: v.thumb,
    // Only videos with something to take away get a label; the rest just show their details.
    badge: v.hasContent ? (v.kind === "prompt" ? "Free prompt" : "Free resource") : undefined,
    badgeTone: v.kind === "prompt" ? "prompt" : "resource",
    meta: videoDetailParts(v).join(" · ") || undefined,
  };
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en");

/** The channel's own numbers, straight from the daily sync. Nothing is shown that wasn't synced. */
function Numbers({ stats }: { stats: PublicStats }) {
  const subs = stats.youtube?.subscribers ?? null;
  const rest = [
    stats.youtube?.views != null ? { value: compact.format(stats.youtube.views), label: "views on YouTube" } : null,
    stats.youtube?.videos != null ? { value: whole.format(stats.youtube.videos), label: "videos so far" } : null,
    stats.instagramFollowers != null ? { value: compact.format(stats.instagramFollowers), label: "followers on Instagram" } : null,
  ].filter((x): x is { value: string; label: string } => Boolean(x));
  if (subs == null && !rest.length) return null;
  const synced = formatDate(stats.day);

  return (
    <section className="pt-[var(--section-gap)]" aria-labelledby="numbers">
      <div className="bl-container">
        <h2 id="numbers" className="sr-only">
          The channel in numbers
        </h2>
        <div className="grid items-end gap-12 lg:grid-cols-12 lg:gap-8">
          {subs != null && (
            <div className="lg:col-span-5">
              <p className="bl-serif bl-figure-xl bl-num">{compact.format(subs)}</p>
              <p className="mt-4 text-[clamp(1.125rem,1.45vw,1.3125rem)] font-medium">people subscribed on YouTube</p>
            </div>
          )}
          {rest.length > 0 && (
            <dl className={`grid gap-y-8 sm:grid-cols-3 ${subs != null ? "lg:col-span-7" : "lg:col-span-12"}`}>
              {rest.map((r, i) => (
                <div key={r.label} className={`flex flex-col-reverse gap-2 sm:border-l sm:px-6 ${i === 0 ? "sm:border-l-0 sm:pl-0" : ""}`}>
                  <dt className="bl-label">{r.label}</dt>
                  <dd className="bl-figure">{r.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {synced && <p className="bl-label mt-8">Live from the channel, last updated {synced}.</p>}
      </div>
    </section>
  );
}

export default async function HomePage() {
  // All cached (lib/public-data.ts): no database trip unless something changed.
  const [settings, resources, videos, stats] = await Promise.all([getPublicSettings(), getPublicResources(), getPublicVideos(), getPublicStats()]);
  const yt = videos.filter((v) => v.platform === "YOUTUBE");
  const ig = videos.filter((v) => v.platform === "INSTAGRAM");
  const clip = (v: PublicVideoCard): TimelineVideo => ({
    href: `/v/${v.slug}`,
    title: v.title,
    thumb: v.thumb,
    date: formatDate(v.publishedAt),
    meta: [formatDuration(v.durationSeconds), v.views != null ? `${compact.format(v.views)} views` : null].filter(Boolean).join(" · ") || null,
  });

  return (
    <PublicShell>
      <PublicHeader settings={settings} />
      <main className="flex-1">
        {/* Hero: the words on five columns, the stage on seven. */}
        <section className="pt-8 lg:pt-6">
          <div className="bl-container grid items-center gap-12 lg:min-h-[calc(100dvh-76px-48px)] lg:grid-cols-[5fr_7fr] lg:gap-20">
            <div className="bl-settle space-y-6">
              <h1 className="bl-display" style={{ "--i": 0 } as React.CSSProperties}>
                Free AI prompts from every video
              </h1>
              <p className="bl-lead" style={{ "--i": 1 } as React.CSSProperties}>
                {settings.tagline}
              </p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-4 pt-2" style={{ "--i": 2 } as React.CSSProperties}>
                <FollowCta links={settings.follow} />
                <a href="#browse" className="bl-link">
                  Find the prompt from a video
                </a>
              </div>
            </div>

            <div className="bl-stage flex min-h-[440px] flex-col lg:min-h-[580px]">
              <div className="bl-roll" aria-hidden />
              <div className="relative flex flex-1 flex-col">
                <ChannelTimeline long={yt.filter((v) => v.format !== "SHORT").map(clip)} shorts={yt.filter((v) => v.format === "SHORT").map(clip)} />
              </div>
            </div>
          </div>
        </section>

        <Numbers stats={stats} />

        <section id="browse" className="scroll-mt-6 pt-[var(--section-gap)]">
          <div className="bl-container space-y-12">
            <div className="grid gap-4 lg:grid-cols-12 lg:items-end lg:gap-8">
              <h2 className="bl-section lg:col-span-6">Find the prompt from a video</h2>
              <p className="bl-lead lg:col-span-5 lg:col-start-8">
                Search a title, or the keyword you commented. Every prompt opens on its own page, ready to copy.
              </p>
            </div>
            <ChannelBrowser
              data={{
                youtube: {
                  // Not yet classified (format null) counts as a normal video until the next sync sorts it.
                  long: yt.filter((v) => v.format !== "SHORT").map(toItem),
                  shorts: yt.filter((v) => v.format === "SHORT").map(toItem),
                },
                instagram: {
                  reels: ig.filter((v) => v.format === "REEL").map(toItem),
                  posts: ig.filter((v) => v.format !== "REEL").map(toItem),
                },
                prompts: resources.map((r) => ({ href: `/r/${r.slug}`, title: r.title, summary: r.summary, keywords: r.keywords })),
              }}
            />
          </div>
        </section>

        {settings.newsletterEnabled && (
          <section className="pt-[var(--section-gap)]">
            <div className="bg-[var(--color-paper-2)] py-[var(--section-gap-s)]">
              <div className="bl-container grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-8">
                <div className="space-y-4 lg:col-span-6">
                  <h2 className="bl-section">New prompts, by email</h2>
                  <p className="bl-lead">One short email when a new video comes out with something to take away. Leave any time.</p>
                </div>
                <div className="lg:col-span-5 lg:col-start-8">
                  <NewsletterForm source="home" />
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
      <PublicFooter settings={settings} />
    </PublicShell>
  );
}
