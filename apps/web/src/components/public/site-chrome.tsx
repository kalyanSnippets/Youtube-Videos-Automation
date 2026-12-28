import Link from "next/link";
import type { FollowLinks } from "@/lib/site";
import { SiteLogo } from "@/components/site-logo";
import "./bloom.css";
import "./noir.css";

/** The few settings the header and footer need (from getPublicSettings, which is cached). */
export interface ChromeSettings {
  siteName: string;
  youtubeUrl: string | null;
  instagramUrl: string | null;
  follow?: FollowLinks;
}

/**
 * Every public page sits in this: the dark cinematic look (noir.css over the Bloom layout classes) and the fonts.
 * Scoped under .bloom so the admin area keeps its own look.
 */
export function PublicShell({ children }: { children: React.ReactNode; theme?: "noir" }) {
  return (
    <div className="bloom noir">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400&display=swap" precedence="default" />
      {children}
    </div>
  );
}

function YouTubeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
    </svg>
  );
}
function InstagramIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
    </svg>
  );
}

export function SocialLinks({ settings }: { settings: ChromeSettings }) {
  return (
    <div className="flex items-center gap-2">
      {settings.youtubeUrl && (
        <a href={settings.youtubeUrl} target="_blank" rel="noopener" aria-label="YouTube" className="bl-pill bl-icon">
          <YouTubeIcon />
        </a>
      )}
      {settings.instagramUrl && (
        <a href={settings.instagramUrl} target="_blank" rel="noopener" aria-label="Instagram" className="bl-pill bl-icon">
          <InstagramIcon />
        </a>
      )}
    </div>
  );
}

/**
 * The floating glass menu bar, on every public page. `current` marks the page you're on.
 * A spacer keeps the page from sliding under it (the homepage hero has its own room, so it passes spacer={false}).
 */
export async function PublicHeader({ settings, current, spacer = true }: { settings: ChromeSettings; current?: "home" | "library"; spacer?: boolean }) {
  return (
    <>
      <nav className="nv-nav" aria-label="Main">
        <Link href="/" className="nv-brand" aria-current={current === "home" ? "page" : undefined} aria-label={`${settings.siteName}, home`}>
          <SiteLogo size={28} tone="public" />
          <span className="hidden sm:inline">{settings.siteName}</span>
        </Link>
        <Link href="/library" aria-current={current === "library" ? "page" : undefined}>
          Videos
        </Link>
        <Link href="/#browse" className="hidden sm:inline-flex">
          Free guides
        </Link>
        {settings.youtubeUrl ? (
          <a href={settings.youtubeUrl} target="_blank" rel="noopener" className="nv-cta">
            Subscribe
          </a>
        ) : (
          <Link href="/#browse" className="nv-cta">
            Find your guide
          </Link>
        )}
      </nav>
      {spacer && <div className="h-24" aria-hidden />}
    </>
  );
}

export function PublicFooter({ settings }: { settings: ChromeSettings }) {
  return (
    <footer className="mt-auto pt-[var(--section-gap-s)]">
      <div className="bl-container">
        <div className="grid gap-10 border-t py-14 md:grid-cols-12 md:gap-8">
          <div className="space-y-3 md:col-span-7">
            <p className="text-[clamp(1.5rem,2.6vw,2.25rem)] font-semibold leading-[1.1] tracking-[var(--tracking-display)]">
              Every resource here is free to use in your own work.
            </p>
            <p className="bl-label">
              © {new Date().getFullYear()} {settings.siteName}
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-x-8 gap-y-3 text-[0.9375rem] md:col-span-4 md:col-start-9 md:self-end">
            <li>
              <Link href="/#browse" className="bl-quiet">All videos</Link>
            </li>
            <li>
              <Link href="/library" className="bl-quiet">Video library</Link>
            </li>
            {settings.youtubeUrl && (
              <li>
                <a href={settings.youtubeUrl} target="_blank" rel="noopener" className="bl-quiet">YouTube</a>
              </li>
            )}
            {settings.instagramUrl && (
              <li>
                <a href={settings.instagramUrl} target="_blank" rel="noopener" className="bl-quiet">Instagram</a>
              </li>
            )}
            <li>
              <Link href="/privacy" className="bl-quiet">Privacy</Link>
            </li>
            <li>
              <Link href="/login" className="bl-quiet">Creator login</Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
