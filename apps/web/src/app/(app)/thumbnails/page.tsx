import Link from "next/link";
import { ImageIcon } from "lucide-react";
import { JOB_STATUS, listJobs } from "@/lib/thumbnail-studio";
import { AutoRefresh } from "@/components/auto-refresh";
import { indiaTime } from "@/lib/utils";
import { StatusBadge } from "../packages/status-badge";
import { StartForm } from "./start-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Thumbnail Studio" };

export default async function ThumbnailStudioPage() {
  const rows = await listJobs().catch(() => []);
  const busy = rows.some((r) => ["queued", "thinking", "drawing"].includes(r.status));
  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl">
      {busy && <AutoRefresh intervalMs={6000} />}
      <div>
        <h1 className="text-xl font-semibold">Thumbnail Studio</h1>
        <p className="mt-1 max-w-2xl text-sm text-text-dim">
          Paste any YouTube link. Hermes reads the video, plans 3 different thumbnail stories with your Thumbnail Director rules (bold but true,
          real logos, your face), scores them, and sends them to your Telegram. Download the one you like, or put it on the video, only when you press it.
        </p>
      </div>
      <StartForm />
      {rows.length === 0 ? (
        <div className="panel p-8 text-center space-y-3">
          <ImageIcon className="mx-auto text-text-faint" size={28} />
          <p className="font-medium">No thumbnails yet</p>
          <p className="text-sm text-text-dim">Paste a YouTube link above to make your first set.</p>
        </div>
      ) : (
        <div className="panel divide-y divide-border-subtle overflow-hidden">
          {rows.map((r) => (
            <Link key={r.id} href={`/thumbnails/${r.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-bg-raised/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://i.ytimg.com/vi/${r.youtubeId}/mqdefault.jpg`} alt="" className="h-12 w-20 rounded object-cover bg-bg-raised" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.title || `youtu.be/${r.youtubeId}`}</p>
                <p className="text-xs text-text-dim">
                  {indiaTime(r.createdAt)}
                  {r.appliedAt ? " · put on YouTube" : ""}
                </p>
              </div>
              <StatusBadge status={r.status} label={JOB_STATUS[r.status] ?? r.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
