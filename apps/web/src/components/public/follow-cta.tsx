"use client";

import { useEffect, useState } from "react";
import type { FollowLinks } from "@/lib/site";

function Play() {
  return (
    <svg width="13" height="13" viewBox="0 0 12 12" aria-hidden>
      <path d="M3.2 1.8v8.4c0 .5.5.8.9.5l6.4-4.2a.6.6 0 0 0 0-1L4.1 1.3c-.4-.3-.9 0-.9.5z" fill="currentColor" />
    </svg>
  );
}
function Plus() {
  return (
    <svg width="13" height="13" viewBox="0 0 12 12" aria-hidden>
      <path d="M6 2v8M2 6h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** The rubber cap in its bezel, beside the label: Bloom's one primary control. */
function Rec({
  href,
  onClick,
  size,
  icon,
  label,
  sub,
  waiting,
}: {
  href: string;
  onClick?: () => void;
  size: "sm" | "lg";
  icon: React.ReactNode;
  label: string;
  sub?: string;
  waiting?: boolean;
}) {
  // In the header it stays quiet: a sheet pill, so the page keeps one rubber primary.
  if (size === "sm") {
    return (
      <a href={href} target="_blank" rel="noopener" onClick={onClick} className="bl-pill">
        {label}
      </a>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener" onClick={onClick} className="bl-rec" data-waiting={waiting ? "true" : undefined}>
      <span className="bl-rec__well">
        <span className="bl-rec__cap">{icon}</span>
      </span>
      <span>
        {label}
        {sub && <span className="bl-rec__sub">{sub}</span>}
      </span>
    </a>
  );
}

/**
 * "Subscribe & Follow" in as few taps as the platforms allow. Neither YouTube nor Instagram lets a
 * website subscribe/follow on a viewer's behalf, so:
 *   1. the button opens YouTube's own "Subscribe to …?" confirmation in a new tab;
 *   2. when the viewer comes back, an "Now follow on Instagram" button is waiting, marked.
 */
export function FollowCta({ links, size = "lg" }: { links: FollowLinks; size?: "sm" | "lg" }) {
  const [step, setStep] = useState<"start" | "instagram" | "done">("start");
  const [back, setBack] = useState(false);

  useEffect(() => {
    if (step !== "instagram") return;
    const onBack = () => document.visibilityState === "visible" && setBack(true);
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("focus", onBack);
    return () => {
      document.removeEventListener("visibilitychange", onBack);
      window.removeEventListener("focus", onBack);
    };
  }, [step]);

  if (!links.youtube && !links.instagram) return null;

  // Only one platform configured: a plain button for it.
  if (!links.youtube || !links.instagram) {
    const href = (links.youtube ?? links.instagram)!;
    return <Rec href={href} size={size} icon={links.youtube ? <Play /> : <Plus />} label={links.youtube ? "Subscribe on YouTube" : "Follow on Instagram"} />;
  }

  if (step === "done") {
    return <p className={`${size === "lg" ? "" : "bl-small"} font-medium text-[var(--color-ok)]`}>Thank you for subscribing and following.</p>;
  }

  if (step === "instagram") {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Rec href={links.instagram} onClick={() => setStep("done")} size={size} icon={<Plus />} label="Step 2 of 2: Follow on Instagram" waiting={back} />
        {size === "lg" && <span className="bl-label">{back ? "Almost done. One more tap." : "Subscribed on YouTube? Now one more tap."}</span>}
      </div>
    );
  }

  return <Rec href={links.youtube} onClick={() => setStep("instagram")} size={size} icon={<Play />} label="Subscribe and follow" sub="YouTube, then Instagram" />;
}
