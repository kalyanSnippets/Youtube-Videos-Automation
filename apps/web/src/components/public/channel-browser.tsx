"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { CardGrid, matches, type CardShape, type GridItem } from "./resource-grid";

export interface ChannelData {
  youtube: { long: GridItem[]; shorts: GridItem[] };
  instagram: { reels: GridItem[]; posts: GridItem[] };
  prompts: GridItem[];
}

type TabId = "youtube" | "instagram" | "prompts";
type SubId = "long" | "shorts" | "reels" | "posts";

const SUBS: Record<"youtube" | "instagram", { id: SubId; label: string; shape: CardShape }[]> = {
  youtube: [
    { id: "long", label: "Videos", shape: "video" },
    { id: "shorts", label: "Shorts", shape: "portrait" },
  ],
  instagram: [
    { id: "reels", label: "Reels", shape: "portrait" },
    { id: "posts", label: "Posts", shape: "square" },
  ],
};

export function ChannelBrowser({ data }: { data: ChannelData }) {
  const lists: Record<SubId, GridItem[]> = {
    long: data.youtube.long,
    shorts: data.youtube.shorts,
    reels: data.instagram.reels,
    posts: data.instagram.posts,
  };
  const firstNonEmpty = (["long", "shorts", "reels", "posts"] as SubId[]).find((s) => lists[s].length) ?? "long";
  const tabOf = (s: SubId): TabId => (s === "long" || s === "shorts" ? "youtube" : "instagram");

  const [tab, setTab] = useState<TabId>(data.youtube.long.length || data.youtube.shorts.length ? "youtube" : data.instagram.reels.length || data.instagram.posts.length ? "instagram" : "prompts");
  const [sub, setSub] = useState<SubId>(firstNonEmpty);
  const [q, setQ] = useState("");

  // Remember the section in the address (#youtube-shorts etc.) so links can point straight at it.
  useEffect(() => {
    const hash = window.location.hash.replace("#", "");
    const [t, s] = hash.split("-") as [TabId, SubId | undefined];
    if (t === "prompts") setTab("prompts");
    if ((t === "youtube" || t === "instagram") && s && SUBS[t].some((x) => x.id === s)) {
      setTab(t);
      setSub(s);
    }
  }, []);
  const go = (t: TabId, s?: SubId) => {
    setTab(t);
    if (s) setSub(s);
    else if (t !== "prompts") setSub(SUBS[t].find((x) => lists[x.id].length)?.id ?? SUBS[t][0]!.id);
    history.replaceState(null, "", `#${t}${t === "prompts" ? "" : `-${s ?? ""}`}`.replace(/-$/, ""));
  };

  const term = q.trim().toLowerCase();
  const searchResults = useMemo(() => {
    if (!term) return null;
    const groups: { label: string; items: GridItem[]; shape: CardShape }[] = [
      { label: "YouTube videos", items: data.youtube.long.filter((i) => matches(i, term)), shape: "video" },
      { label: "YouTube Shorts", items: data.youtube.shorts.filter((i) => matches(i, term)), shape: "portrait" },
      { label: "Instagram Reels", items: data.instagram.reels.filter((i) => matches(i, term)), shape: "portrait" },
      { label: "Instagram posts", items: data.instagram.posts.filter((i) => matches(i, term)), shape: "square" },
      { label: "More resources", items: data.prompts.filter((i) => matches(i, term)), shape: "none" },
    ];
    return groups.filter((g) => g.items.length);
  }, [term, data]);

  const tabButton = (id: TabId, label: string, count?: string | null) => (
    <button key={id} type="button" onClick={() => go(id)} aria-pressed={tab === id}>
      {label}
      {count && <span className="bl-count">{count}</span>}
    </button>
  );

  const currentSubs = tab === "prompts" ? [] : SUBS[tab];
  const current = currentSubs.find((s) => s.id === sub) ?? currentSubs[0];

  return (
    <div className="space-y-8">
      <div className="relative max-w-[42rem]">
        <Search size={18} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[var(--color-muted)]" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          type="search"
          name="q"
          aria-label="Search videos, prompts and resources"
          placeholder="Search a title or a keyword"
          autoComplete="off"
          className="bl-input"
          style={{ paddingLeft: 48 }}
        />
      </div>

      {searchResults ? (
        searchResults.length ? (
          searchResults.map((g) => (
            <section key={g.label} className="space-y-5">
              <h3 className="bl-item">{g.label}</h3>
              <CardGrid items={g.items} shape={g.shape} />
            </section>
          ))
        ) : (
          <div className="bl-well px-6 py-12 text-center">
            <p className="font-medium">Nothing matches &ldquo;{q.trim()}&rdquo;.</p>
            <p className="bl-muted mt-1 text-[0.9375rem]">Try one word from the video title, or the keyword you commented.</p>
          </div>
        )
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="bl-seg" role="group" aria-label="Where">
              {tabButton("youtube", "YouTube")}
              {tabButton("instagram", "Instagram")}
              {data.prompts.length > 0 && tabButton("prompts", "More resources", String(data.prompts.length))}
            </div>
            {tab !== "prompts" && (
              <div className="bl-seg" role="group" aria-label="Format">
                {currentSubs.map((s) => (
                  <button key={s.id} type="button" onClick={() => go(tabOf(s.id), s.id)} aria-pressed={current?.id === s.id}>
                    {s.label}
                    <span className="bl-count">{lists[s.id].length}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {tab === "prompts" ? (
            <CardGrid items={data.prompts} shape="none" />
          ) : current && lists[current.id].length ? (
            <CardGrid items={lists[current.id]} shape={current.shape} />
          ) : (
            <div className="bl-well px-6 py-12 text-center">
              <p className="font-medium">Nothing here yet.</p>
              <p className="bl-muted mt-1 text-[0.9375rem]">New videos show up here within the hour after they go live.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
