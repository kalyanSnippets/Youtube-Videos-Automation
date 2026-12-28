import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { getPublicResources, getPublicSettings, getPublicStats, getPublicVideos, type PublicVideoCard } from "@/lib/public-data";
import { PublicFooter, PublicShell } from "@/components/public/site-chrome";
import { ChannelBrowser } from "@/components/public/channel-browser";
import type { GridItem } from "@/components/public/resource-grid";
import { NewsletterForm } from "@/components/public/newsletter-form";
import { Reveal, TaglineReveal } from "@/components/public/noir-motion";
import { SiteLogo } from "@/components/site-logo";
import { descriptionSummary, videoDetailParts } from "@/lib/video-details";
import "@/components/public/noir.css";

export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#000000" };

export async function generateMetadata(): Promise<Metadata> {
  const s = await getPublicSettings().catch(() => null);
  const title = s ? `${s.siteName} · Free AI guides from every video` : "Free AI guides from every video";
  const description = "Comment the word on a video and get the full guide in your DMs, or find it here: setup steps, prompts and files, free.";
  return { title, description, openGraph: { title, description, type: "website" } };
}

function toItem(v: PublicVideoCard): GridItem {
  return {
    href: `/v/${v.slug}`,
    title: v.title,
    summary: descriptionSummary(v.description),
    keywords: v.keyword && v.hasContent ? [v.keyword.split(",")[0]!.trim()] : [],
    thumbnail: v.thumb,
    badge: v.hasContent ? "Free Resource" : undefined,
    badgeTone: v.kind === "prompt" ? "prompt" : "resource",
    meta: videoDetailParts(v).join(" · ") || undefined,
  };
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

function ArrowDown() {
  return (
    <svg width="18" height="18" viewBox="0 0 256 256" fill="currentColor" aria-hidden>
      <path d="M205.66 149.66l-72 72a8 8 0 0 1-11.32 0l-72-72a8 8 0 0 1 11.32-11.32L120 196.69V40a8 8 0 0 1 16 0v156.69l58.34-58.35a8 8 0 0 1 11.32 11.32z" />
    </svg>
  );
}
function PlayIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 256 256" fill="currentColor" aria-hidden>
      <path d="M240 128a15.74 15.74 0 0 1-7.6 13.51L88.32 229.65a16 16 0 0 1-16.2.3A15.86 15.86 0 0 1 64 216.13V39.87a15.86 15.86 0 0 1 8.12-13.82 16 16 0 0 1 16.2.3l144.08 88.14A15.74 15.74 0 0 1 240 128z" />
    </svg>
  );
}

/** Floating glass nav, sized to its content. */
function Nav({ siteName, youtubeUrl }: { siteName: string; youtubeUrl: string | null }) {
  return (
    <nav className="nv-nav" aria-label="Main">
      <Link href="/" className="nv-brand" aria-current="page" aria-label={`${siteName}, home`}>
        <SiteLogo size={28} tone="public" />
        <span className="hidden sm:inline">{siteName}</span>
      </Link>
      <Link href="/library">Videos</Link>
      <a href="#browse" className="hidden sm:inline-flex">
        Free guides
      </a>
      {youtubeUrl ? (
        <a href={youtubeUrl} target="_blank" rel="noopener" className="nv-cta">
          Subscribe
        </a>
      ) : (
        <a href="#browse" className="nv-cta">
          Find your guide
        </a>
      )}
    </nav>
  );
}

/** The hero's picture: the real comment to DM flow, with a real keyword from the channel. */
function DmPreview({ keyword, title }: { keyword: string; title: string }) {
  return (
    <div className="relative mx-auto w-full max-w-[360px] rounded-[32px] border border-[#272727] bg-[#181818] p-4" aria-label="How the guide reaches you">
      <div className="rounded-[24px] bg-black p-4">
        <p className="caption-4 pb-3">Comments</p>
        <div className="flex items-start gap-3">
          <span className="h-8 w-8 shrink-0 rounded-full bg-[#272727]" aria-hidden />
          <div className="min-w-0">
            <p className="caption-4">you · just now</p>
            <p className="text-base font-semibold text-white">{keyword}</p>
          </div>
        </div>
        <div className="my-4 h-px bg-[#272727]" />
        <p className="caption-4 pb-3">Messages</p>
        <div className="space-y-2">
          <p className="nv-bubble nv-in" style={{ "--i": 6 } as React.CSSProperties}>
            Here&apos;s the guide you asked for 👇
          </p>
          <p className="nv-bubble nv-in block" style={{ "--i": 8 } as React.CSSProperties}>
            <span className="block truncate font-semibold">{title}</span>
            <span className="caption-4">Setup steps · prompts · files</span>
          </p>
          <div className="nv-in flex justify-end" style={{ "--i": 11 } as React.CSSProperties}>
            <p className="nv-bubble" data-me="true">
              Thank you!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Real thumbnails sliding by in two rows. Each row is doubled so the loop has no seam. */
function Reel({ videos }: { videos: PublicVideoCard[] }) {
  if (videos.length < 3) return null;
  const half = Math.ceil(videos.length / 2);
  const rows = videos.length >= 8 ? [videos.slice(0, half), videos.slice(half)] : [videos];
  return (
    <div className="nv-reel" aria-label="Recent videos">
      {rows.map((row, r) => {
        const filled = row.length < 6 ? [...row, ...row, ...row].slice(0, Math.max(6, row.length)) : row;
        return (
          <div key={r} className="nv-track" data-dir={r === 1 ? "back" : undefined} style={{ "--dur": `${filled.length * 7}s` } as React.CSSProperties}>
            {[...filled, ...filled].map((v, i) => (
              <Link key={`${v.id}-${i}`} href={`/v/${v.slug}`} className="nv-frame" tabIndex={i >= filled.length ? -1 : undefined} aria-hidden={i >= filled.length ? true : undefined}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.thumb} alt={i >= filled.length ? "" : v.title} loading="lazy" />
                <span>{v.title}</span>
              </Link>
            ))}
          </div>
        );
      })}
    </div>
  );
}

const STEPS = [
  { title: "Comment the word", text: "Every video ends with one word to comment. Type it under the video or the reel." },
  { title: "Get it in your DMs", text: "A message lands in a minute or two with a link to that video's guide." },
  { title: "Copy, download, build", text: "Open the guide here: the exact steps, the prompts to copy and the files to download." },
];

const FAQ = [
  { q: "Is everything really free?", a: "Yes. Every guide, prompt and file on this site is free, and you can use it in your own work." },
  { q: "I commented but no DM came.", a: "DMs can take a few minutes. If it still hasn't arrived, search the video's title or the word you commented below and open the guide here." },
  { q: "Do I need to sign up?", a: "No. Guides open straight away. The email list is optional, for when you want new guides as they come out." },
  { q: "What is in a guide?", a: "The steps from the video, written out so you can follow along, plus the prompts and any files, ready to copy or download." },
  { q: "Where are the full files?", a: "When a video comes with files, its guide page has a Download ZIP button with everything in one go." },
  { q: "Can I watch the video again?", a: "Every guide links back to its video on YouTube or Instagram, and the Videos page has the full library." },
];

export default async function HomePage() {
  // All cached (lib/public-data.ts): no database trip unless something changed.
  const [settings, resources, videos, stats] = await Promise.all([getPublicSettings(), getPublicResources(), getPublicVideos(), getPublicStats()]);
  const yt = videos.filter((v) => v.platform === "YOUTUBE");
  const ig = videos.filter((v) => v.platform === "INSTAGRAM");
  const wide = yt.filter((v) => v.format !== "SHORT").slice(0, 16);
  const example = videos.find((v) => v.hasContent && v.keyword);
  const subs = stats.youtube?.subscribers ?? null;
  const guides = videos.filter((v) => v.hasContent).length + resources.length;

  return (
    <PublicShell theme="noir">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-black">
          Skip to content
        </a>
        <Nav siteName={settings.siteName} youtubeUrl={settings.youtubeUrl} />
        <main id="main" className="flex-1">
          {/* Hero: the offer and the next step, with the real comment to DM flow beside it. */}
          <section className="px-[var(--gutter)] pb-16 pt-32 lg:pb-24 lg:pt-40">
            <div className="mx-auto grid max-w-[1280px] items-center gap-16 lg:grid-cols-[7fr_5fr]">
              <div className="space-y-8">
                <p className="caption-4 nv-in inline-flex items-center gap-2 rounded-full border border-[#313131] px-3 py-1" style={{ "--i": 0 } as React.CSSProperties}>
                  <span className="h-2 w-2 rounded-full bg-[var(--color-accent)]" aria-hidden />
                  {guides > 0 ? `${guides} free guides and counting` : "Free guides from every video"}
                </p>
                <h1 className="heading-1 nv-in max-w-[680px]" style={{ "--i": 1 } as React.CSSProperties}>
                  <span className="nv-gradient">
                    The AI guide from <br className="hidden sm:block" />
                    every video, free.
                  </span>
                </h1>
                <p className="body-lead nv-in max-w-[680px]" style={{ "--i": 2 } as React.CSSProperties}>
                  Comment the word on any {settings.siteName} video and the full guide lands in your DMs. Or find it right here: the steps, the prompts and the files.
                </p>
                <div className="nv-in flex flex-wrap items-center gap-4" style={{ "--i": 3 } as React.CSSProperties}>
                  <a href="#browse" className="nv-button">
                    Find your guide <ArrowDown />
                  </a>
                  {settings.youtubeUrl && (
                    <a href={settings.youtubeUrl} target="_blank" rel="noopener" className="nv-ghost">
                      <PlayIcon /> Watch on YouTube
                    </a>
                  )}
                </div>
                {subs != null && (
                  <p className="caption-4 nv-in" style={{ "--i": 4 } as React.CSSProperties}>
                    <span className="text-sm font-semibold text-white">{compact.format(subs)}</span> people subscribed on YouTube
                    {stats.instagramFollowers != null && (
                      <>
                        {" · "}
                        <span className="text-sm font-semibold text-white">{compact.format(stats.instagramFollowers)}</span> on Instagram
                      </>
                    )}
                  </p>
                )}
              </div>
              <div className="nv-in" style={{ "--i": 3 } as React.CSSProperties}>
                <DmPreview keyword={example?.keyword?.split(",")[0]?.trim().toUpperCase() || "GUIDE"} title={example?.title ?? "Your free setup guide"} />
              </div>
            </div>
          </section>

          <Reel videos={wide} />

          {/* How it works: three steps. */}
          <section className="px-[var(--gutter)] pt-24 lg:pt-32" aria-labelledby="how">
            <div className="mx-auto max-w-[1280px] space-y-12">
              <Reveal className="max-w-[680px] space-y-4">
                <h2 id="how" className="heading-2">
                  Three steps, <br className="hidden sm:block" />
                  about two minutes.
                </h2>
                <p className="body-lead">No sign up, no paywall. You watch, you comment, you build.</p>
              </Reveal>
              <ol className="grid gap-4 lg:grid-cols-3">
                {STEPS.map((s, i) => (
                  <Reveal key={s.title} as="li" i={i} className="nv-step space-y-4">
                    <span className="nv-num">{i + 1}</span>
                    <h3 className="heading-5">{s.title}</h3>
                    <p className="body-3">{s.text}</p>
                  </Reveal>
                ))}
              </ol>
            </div>
          </section>

          {/* The tagline, lit word by word. */}
          <section className="px-[var(--gutter)] py-24 lg:py-40" aria-label="Why these guides">
            <div className="mx-auto max-w-[1280px]">
              <TaglineReveal
                className="heading-2 max-w-[900px] lg:text-6xl lg:leading-none"
                text="Every guide comes from a real video. Watch it once, then copy the *exact* steps and build it *yourself.*"
              />
            </div>
          </section>

          {/* Find your guide: the search and every video. */}
          <section id="browse" className="scroll-mt-24 px-[var(--gutter)]" aria-labelledby="browse-title">
            <div className="mx-auto max-w-[1280px] space-y-12">
              <Reveal className="grid gap-4 lg:grid-cols-12 lg:items-end lg:gap-8">
                <h2 id="browse-title" className="heading-2 lg:col-span-6">
                  Find your guide
                </h2>
                <p className="body-lead lg:col-span-5 lg:col-start-8">
                  Search the video&apos;s title or the word you commented. Every guide opens on its own page, ready to copy or download.
                </p>
              </Reveal>
              <ChannelBrowser
                data={{
                  youtube: {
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

          {/* Questions, side by side. */}
          <section className="px-[var(--gutter)] pt-24 lg:pt-32" aria-labelledby="faq">
            <div className="mx-auto grid max-w-[1280px] gap-12 lg:grid-cols-12 lg:gap-8">
              <Reveal className="lg:col-span-4">
                <h2 id="faq" className="heading-2">
                  Questions
                </h2>
              </Reveal>
              <dl className="nv-faq grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:col-span-8">
                {FAQ.map((f, i) => (
                  <Reveal key={f.q} i={i % 2}>
                    <dt>{f.q}</dt>
                    <dd>{f.a}</dd>
                  </Reveal>
                ))}
              </dl>
            </div>
          </section>

          {/* Last call: the same action as the top, plus the email list. */}
          <section className="px-[var(--gutter)] pt-24 lg:pt-32">
            <Reveal className="mx-auto max-w-[1280px] rounded-[32px] border border-[#272727] bg-[#181818] p-8 sm:p-12 lg:p-16">
              <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-8">
                <div className="space-y-6 lg:col-span-6">
                  <h2 className="heading-2">
                    Your next build <br className="hidden sm:block" />
                    starts with one comment.
                  </h2>
                  <a href="#browse" className="nv-button">
                    Find your guide <ArrowDown />
                  </a>
                </div>
                {settings.newsletterEnabled && (
                  <div className="space-y-4 lg:col-span-5 lg:col-start-8">
                    <p className="title-2">Or get new guides by email</p>
                    <p className="body-3">One short email when a new video comes out with something to take away. Leave any time.</p>
                    <NewsletterForm source="home" />
                  </div>
                )}
              </div>
            </Reveal>
          </section>
        </main>
        <PublicFooter settings={settings} />
    </PublicShell>
  );
}
