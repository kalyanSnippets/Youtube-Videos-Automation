import type { Competitor } from "./step-rules";

/**
 * Creator watch for Idea & Research: for each followed creator, their recent uploads scored against
 * that creator's own normal (views per hour vs their median), so a small channel's breakout counts and a
 * big channel's ordinary video doesn't. The reference video is the biggest breakout of the last 14 days.
 * Uses the site's YouTube Data API key (about 3 quota units per creator; 100 more to look up a creator
 * by name).
 */

const API = "https://www.googleapis.com/youtube/v3";
const WINDOW_DAYS = 14;

export interface WatchVideo {
  creator: string;
  videoId: string;
  title: string;
  url: string;
  thumbnail: string;
  description: string;
  publishedAt: string;
  ageDays: number;
  views: number;
  viewsPerHour: number;
  /** Views per hour divided by the creator's median for that format: 2 = twice their normal. */
  vsNormal: number;
  isShort: boolean;
  /** Topic search only: the extra metrics the ranking used. */
  likes?: number;
  comments?: number;
  /** (likes + comments) / views, in %. */
  engagement?: number;
  /** Views / the channel's subscribers, in %: above 100 means it reached well beyond the channel. */
  reach?: number;
  /** 0-100 blend of outlier, speed, reach and engagement. */
  score?: number;
}

export interface CreatorReference {
  name: string;
  channelId: string | null;
  channelTitle: string | null;
  handle: string | null;
  avatar: string | null;
  subscribers: number | null;
  reference: WatchVideo | null;
  /** Why there's no reference, or a caveat (e.g. "no breakout: their best recent video"). */
  note: string | null;
  discovered?: boolean;
}

/** Kept for older callers. */
export interface CompetitorWatch {
  available: boolean;
  note?: string;
  top: WatchVideo[];
  shorts: WatchVideo[];
  quiet: string[];
}

function seconds(iso: string): number {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return 0;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

async function yt<T>(path: string, params: Record<string, string>, key: string): Promise<T> {
  const res = await fetch(`${API}/${path}?${new URLSearchParams({ ...params, key })}`, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`YouTube ${path} ${res.status}`);
  return (await res.json()) as T;
}

interface Thumbs {
  default?: { url: string };
  medium?: { url: string };
  high?: { url: string };
}
interface ChannelItem {
  id: string;
  snippet: { title: string; customUrl?: string; thumbnails?: Thumbs };
  statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean };
}
interface VideoItem {
  id: string;
  snippet: { title: string; description?: string; publishedAt: string; thumbnails?: Thumbs; channelId?: string; channelTitle?: string };
  statistics: { viewCount?: string; likeCount?: string; commentCount?: string };
  contentDetails: { duration: string };
}

/** Find the channel: by id, then by @handle, then by searching the name. */
async function findChannel(c: Competitor, key: string): Promise<ChannelItem | null> {
  const part = "snippet,statistics";
  if (c.channelId) {
    const r = await yt<{ items?: ChannelItem[] }>("channels", { part, id: c.channelId }, key);
    if (r.items?.[0]) return r.items[0];
  }
  if (c.handle) {
    const r = await yt<{ items?: ChannelItem[] }>("channels", { part, forHandle: c.handle.replace(/^@?/, "@") }, key);
    if (r.items?.[0]) return r.items[0];
  }
  const s = await yt<{ items?: { id: { channelId: string } }[] }>("search", { part: "snippet", type: "channel", q: c.name, maxResults: "1" }, key);
  const id = s.items?.[0]?.id.channelId;
  if (!id) return null;
  const r = await yt<{ items?: ChannelItem[] }>("channels", { part, id }, key);
  return r.items?.[0] ?? null;
}

async function recentVideos(channelId: string, creator: string, key: string, now: number): Promise<WatchVideo[]> {
  const list = await yt<{ items?: { contentDetails: { videoId: string } }[] }>(
    "playlistItems",
    { part: "contentDetails", playlistId: `UU${channelId.slice(2)}`, maxResults: "25" },
    key,
  );
  const ids = (list.items ?? []).map((i) => i.contentDetails.videoId);
  if (!ids.length) return [];
  const vids = await yt<{ items?: VideoItem[] }>("videos", { part: "snippet,statistics,contentDetails", id: ids.join(",") }, key);
  const rows: WatchVideo[] = (vids.items ?? []).map((v) => {
    const ageHours = Math.max(1, (now - Date.parse(v.snippet.publishedAt)) / 3_600_000);
    const views = Number(v.statistics.viewCount ?? 0);
    const t = v.snippet.thumbnails;
    return {
      creator,
      videoId: v.id,
      title: v.snippet.title,
      url: `https://www.youtube.com/watch?v=${v.id}`,
      thumbnail: t?.high?.url ?? t?.medium?.url ?? t?.default?.url ?? `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
      description: (v.snippet.description ?? "").slice(0, 600),
      publishedAt: v.snippet.publishedAt.slice(0, 10),
      ageDays: Math.round((ageHours / 24) * 10) / 10,
      views,
      viewsPerHour: Math.round(views / ageHours),
      vsNormal: 0,
      isShort: seconds(v.contentDetails.duration) <= 61,
    };
  });
  // The creator's normal, per format: long videos and Shorts behave very differently.
  for (const short of [false, true]) {
    const group = rows.filter((r) => r.isShort === short);
    const norm = median(group.map((r) => r.viewsPerHour)) || 1;
    for (const r of group) r.vsNormal = Math.round((r.viewsPerHour / norm) * 10) / 10;
  }
  return rows;
}

/** One creator's reference: the biggest breakout of the last 14 days (long videos first). */
export async function creatorReference(c: Competitor, now = Date.now(), discovered = false, opts: { windowDays?: number; match?: (title: string) => boolean } = {}): Promise<CreatorReference> {
  const window = opts.windowDays ?? WINDOW_DAYS;
  const key = process.env.YOUTUBE_API_KEY;
  const base: CreatorReference = { name: c.name, channelId: c.channelId ?? null, channelTitle: null, handle: c.handle ?? null, avatar: null, subscribers: null, reference: null, note: null, discovered };
  if (!key) return { ...base, note: "YOUTUBE_API_KEY isn't set on the site, so their videos couldn't be read." };
  try {
    const ch = await findChannel(c, key);
    if (!ch) return { ...base, note: "Couldn't find this channel on YouTube. Check the name or @handle in Settings → Step rules." };
    const info: CreatorReference = {
      ...base,
      channelId: ch.id,
      channelTitle: ch.snippet.title,
      handle: ch.snippet.customUrl ?? base.handle,
      avatar: ch.snippet.thumbnails?.medium?.url ?? ch.snippet.thumbnails?.default?.url ?? null,
      subscribers: ch.statistics?.hiddenSubscriberCount ? null : Number(ch.statistics?.subscriberCount ?? 0) || null,
    };
    const videos = await recentVideos(ch.id, c.name, key, now);
    const recent = videos.filter((v) => v.ageDays <= window && (!opts.match || opts.match(v.title)));
    if (opts.match && !recent.length) return { ...info, note: `Nothing on this topic in the last ${window} days.` };
    const byBreakout = (a: WatchVideo, b: WatchVideo) => b.vsNormal - a.vsNormal || b.viewsPerHour - a.viewsPerHour;
    const best = recent.filter((v) => !v.isShort).sort(byBreakout)[0] ?? recent.filter((v) => v.isShort).sort(byBreakout)[0];
    if (best) return { ...info, reference: best, note: best.vsNormal < 1.2 ? `No clear breakout in ${window} days: this is their strongest recent video.` : null };
    const latest = videos.filter((v) => !v.isShort).sort((a, b) => a.ageDays - b.ageDays)[0];
    if (latest) return { ...info, reference: latest, note: `No uploads in the last ${window} days: this is their latest video (${latest.publishedAt}).` };
    return { ...info, note: "No public videos found." };
  } catch (e) {
    return { ...base, note: `Couldn't read their videos: ${(e as Error).message}` };
  }
}

export async function creatorReferences(list: Competitor[], now = Date.now(), discovered = false, opts: { windowDays?: number; match?: (title: string) => boolean } = {}): Promise<CreatorReference[]> {
  return Promise.all(list.map((c) => creatorReference(c, now, discovered, opts)));
}

/** Does a title look like it's about the topic? (Any 2 of its meaningful words, or 1 if it has only 1.) */
export function topicMatcher(topic: string): (title: string) => boolean {
  const stop = new Set(["the", "and", "for", "with", "how", "what", "your", "you", "from", "into", "this", "that", "best", "new", "use", "using", "make", "build", "beginners", "guide", "tutorial"]);
  const words = [...new Set(topic.toLowerCase().split(/[^a-z0-9+.#]+/).filter((w) => w.length > 2 && !stop.has(w)))];
  if (!words.length) return () => true;
  const need = Math.min(2, words.length);
  return (title) => {
    const t = title.toLowerCase();
    return words.filter((w) => t.includes(w)).length >= need;
  };
}

const chunk = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/** Rank 0..1 of each value within the list (ties share a rank). */
function percentile(xs: number[]): number[] {
  const sorted = [...xs].sort((a, b) => a - b);
  return xs.map((x) => (xs.length < 2 ? 1 : sorted.indexOf(x) / (xs.length - 1)));
}

export interface TopicSearch {
  available: boolean;
  note?: string;
  references: CreatorReference[];
  /** How many videos were compared. */
  compared: number;
}

/**
 * The best reference videos on a topic from ALL of YouTube (any channel, big or small), last `days` days.
 * Each candidate is scored on: outlier (views/hour vs that channel's own normal, 40%), speed (views/hour, 25%),
 * reach (views vs the channel's subscribers, 20%) and engagement ((likes + comments) / views, 15%), each as a
 * rank within the candidates. One video per channel. Quota: 100 units per search query, about 80 more in all.
 */
export async function topicReferences(queries: string[], opts: { days?: number; count?: number; now?: number } = {}): Promise<TopicSearch> {
  const key = process.env.YOUTUBE_API_KEY;
  const days = opts.days ?? 30;
  const count = opts.count ?? 5;
  const now = opts.now ?? Date.now();
  if (!key) return { available: false, note: "YOUTUBE_API_KEY isn't set on the site, so YouTube couldn't be searched.", references: [], compared: 0 };
  const after = new Date(now - days * 86_400_000).toISOString();

  // 1) Search each query for the most-viewed videos of the window.
  const ids = new Set<string>();
  for (const q of queries.slice(0, 3)) {
    const r = await yt<{ items?: { id: { videoId?: string } }[] }>(
      "search",
      { part: "snippet", type: "video", q, order: "viewCount", publishedAfter: after, maxResults: "25", relevanceLanguage: "en" },
      key,
    );
    for (const it of r.items ?? []) if (it.id.videoId) ids.add(it.id.videoId);
  }
  if (!ids.size) return { available: true, note: `No videos found on YouTube for: ${queries.join(", ")}.`, references: [], compared: 0 };

  // 2) Their numbers, and their channels' numbers.
  const vids: VideoItem[] = [];
  for (const part of chunk([...ids], 50)) vids.push(...((await yt<{ items?: VideoItem[] }>("videos", { part: "snippet,statistics,contentDetails", id: part.join(",") }, key)).items ?? []));
  const chIds = [...new Set(vids.map((v) => v.snippet.channelId).filter((x): x is string => Boolean(x)))];
  const channels = new Map<string, ChannelItem>();
  for (const part of chunk(chIds, 50)) for (const c of (await yt<{ items?: ChannelItem[] }>("channels", { part: "snippet,statistics", id: part.join(",") }, key)).items ?? []) channels.set(c.id, c);

  type Cand = { v: WatchVideo; ch: ChannelItem | undefined; subs: number };
  let cands: Cand[] = vids
    .map((v) => {
      const ageHours = Math.max(1, (now - Date.parse(v.snippet.publishedAt)) / 3_600_000);
      const views = Number(v.statistics.viewCount ?? 0);
      const likes = Number(v.statistics.likeCount ?? 0);
      const comments = Number(v.statistics.commentCount ?? 0);
      const ch = channels.get(v.snippet.channelId ?? "");
      const subs = ch?.statistics?.hiddenSubscriberCount ? 0 : Number(ch?.statistics?.subscriberCount ?? 0);
      const t = v.snippet.thumbnails;
      const w: WatchVideo = {
        creator: v.snippet.channelTitle ?? ch?.snippet.title ?? "",
        videoId: v.id,
        title: v.snippet.title,
        url: `https://www.youtube.com/watch?v=${v.id}`,
        thumbnail: t?.high?.url ?? t?.medium?.url ?? t?.default?.url ?? `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
        description: (v.snippet.description ?? "").slice(0, 600),
        publishedAt: v.snippet.publishedAt.slice(0, 10),
        ageDays: Math.round((ageHours / 24) * 10) / 10,
        views,
        viewsPerHour: Math.round(views / ageHours),
        vsNormal: 0,
        isShort: seconds(v.contentDetails.duration) <= 61,
        likes,
        comments,
        engagement: views ? Math.round(((likes + comments) / views) * 1000) / 10 : 0,
        reach: subs ? Math.round((views / subs) * 100) : undefined,
      };
      return { v: w, ch, subs };
    })
    .filter((c) => c.v.views >= 1000);

  // 3) Best video per channel, then the channel's normal for the fastest 15 (2 quota units each).
  const perChannel = new Map<string, Cand>();
  for (const c of cands) {
    const k = c.ch?.id ?? c.v.creator;
    if (!perChannel.has(k) || perChannel.get(k)!.v.viewsPerHour < c.v.viewsPerHour) perChannel.set(k, c);
  }
  cands = [...perChannel.values()].sort((a, b) => b.v.viewsPerHour - a.v.viewsPerHour).slice(0, 15);
  await Promise.all(
    cands.map(async (c) => {
      if (!c.ch) return;
      try {
        const recent = await recentVideos(c.ch.id, c.v.creator, key, now);
        const same = recent.filter((r) => r.isShort === c.v.isShort && r.videoId !== c.v.videoId);
        const norm = median(same.map((r) => r.viewsPerHour));
        c.v.vsNormal = norm ? Math.round((c.v.viewsPerHour / norm) * 10) / 10 : 1;
      } catch {
        c.v.vsNormal = 1;
      }
    }),
  );

  // 4) Blend.
  const out = percentile(cands.map((c) => c.v.vsNormal));
  const speed = percentile(cands.map((c) => c.v.viewsPerHour));
  const reach = percentile(cands.map((c) => c.v.reach ?? 0));
  const eng = percentile(cands.map((c) => c.v.engagement ?? 0));
  cands.forEach((c, i) => (c.v.score = Math.round(100 * (0.4 * out[i]! + 0.25 * speed[i]! + 0.2 * reach[i]! + 0.15 * eng[i]!))));
  const top = cands.sort((a, b) => (b.v.score ?? 0) - (a.v.score ?? 0)).slice(0, count);
  return {
    available: true,
    compared: vids.length,
    references: top.map((c) => ({
      name: c.ch?.snippet.title ?? c.v.creator,
      channelId: c.ch?.id ?? null,
      channelTitle: c.ch?.snippet.title ?? c.v.creator,
      handle: c.ch?.snippet.customUrl ?? null,
      avatar: c.ch?.snippet.thumbnails?.medium?.url ?? c.ch?.snippet.thumbnails?.default?.url ?? null,
      subscribers: c.subs || null,
      reference: c.v,
      note: null,
    })),
  };
}

/** Older Idea Lab: a flat list of breakouts across creators. */
export async function runCompetitorWatch(competitors: Competitor[], now = Date.now()): Promise<CompetitorWatch> {
  if (!process.env.YOUTUBE_API_KEY) return { available: false, note: "YOUTUBE_API_KEY is not set, so the competitor watch was skipped.", top: [], shorts: [], quiet: [] };
  const refs = await creatorReferences(competitors, now);
  const vids = refs.map((r) => r.reference).filter((v): v is WatchVideo => Boolean(v));
  return {
    available: true,
    top: vids.filter((v) => !v.isShort).sort((a, b) => b.vsNormal - a.vsNormal),
    shorts: vids.filter((v) => v.isShort),
    quiet: refs.filter((r) => !r.reference).map((r) => r.name),
  };
}

export function competitorWatchPrompt(w: CompetitorWatch): string {
  if (!w.available) return `\n\nCOMPETITOR WATCH: not available (${w.note}).`;
  return `\n\nCOMPETITOR WATCH:\n${w.top.map((v) => `- ${v.creator}: "${v.title}" (${v.url}) ${v.vsNormal}x their normal`).join("\n")}`;
}
