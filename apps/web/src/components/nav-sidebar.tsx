"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderKanban, Package, Sparkles, MessagesSquare, Settings, Mail, Film, BarChart3, Radar, Image as ImageIcon } from "lucide-react";
import { NeedsBadge, useNeedsCount } from "@/components/needs-badge";
import { cn } from "@/lib/utils";
import { SiteLogo } from "@/components/site-logo";

/** Grouped so the everyday creator tools are on top and the video-production studio is separate. */
export const NAV_GROUPS: { title: string; items: { href: string; label: string; icon: typeof Film }[] }[] = [
  { title: "", items: [{ href: "/mission", label: "Mission Control", icon: Radar }] },
  {
    title: "Channel",
    items: [
      { href: "/videos", label: "Videos & resources", icon: Film },
      { href: "/comment-bot", label: "Comment Bot", icon: MessagesSquare },
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/subscribers", label: "Subscribers", icon: Mail },
    ],
  },
  {
    title: "Studio",
    items: [
      { href: "/projects/new", label: "Start New Video", icon: Sparkles },
      { href: "/projects", label: "Projects", icon: FolderKanban },
      { href: "/packages", label: "Upload Packages", icon: Package },
      { href: "/thumbnails", label: "Thumbnail Studio", icon: ImageIcon },
    ],
  },
  { title: "", items: [{ href: "/settings", label: "Settings", icon: Settings }] },
];

/** "/projects" isn't active on "/projects/new" (Start New Video has its own item). */
export function navActive(pathname: string, href: string): boolean {
  if (href === "/projects" && pathname.startsWith("/projects/new")) return false;
  return pathname === href || pathname.startsWith(href + "/");
}

export function NavSidebar() {
  const pathname = usePathname();
  const needs = useNeedsCount();
  return (
    <aside className="hidden md:flex w-60 shrink-0 border-r border-border bg-bg-panel flex-col">
      <div className="h-16 flex items-center gap-2 px-5 border-b border-border">
        <SiteLogo size={30} />
        <span className="font-semibold text-sm">AI with Kalyan OS</span>
      </div>
      <nav className="flex-1 py-4 px-3 space-y-5 overflow-y-auto">
        {NAV_GROUPS.map((group, i) => (
          <div key={group.title || i} className="space-y-1">
            {group.title && <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-text-faint">{group.title}</p>}
            {group.items.map((item) => {
              const active = navActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition",
                    active ? "bg-bg-raised text-text border border-border" : "text-text-dim hover:text-text hover:bg-bg-raised/60",
                  )}
                >
                  <Icon size={16} />
                  <span className="flex-1">{item.label}</span>
                  {item.href === "/mission" && <NeedsBadge {...needs} />}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  );
}
