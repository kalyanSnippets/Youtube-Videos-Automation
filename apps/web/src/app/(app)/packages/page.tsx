import Link from "next/link";
import { Package, Plus } from "lucide-react";
import { listPackages } from "@/lib/packages/core";
import { STATUS_LABEL, WORKING } from "@/lib/packages/pipeline";
import { AutoRefresh } from "@/components/auto-refresh";
import { StatusBadge } from "./status-badge";

export const dynamic = "force-dynamic";
export const metadata = { title: "Upload Packages" };

function when(d: Date) {
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default async function PackagesPage() {
  const rows = await listPackages().catch(() => []);
  const busy = rows.some((r) => (WORKING as readonly string[]).includes(r.status) || r.status === "waiting_file");

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl">
      {busy && <AutoRefresh intervalMs={6000} />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Upload Packages</h1>
          <p className="mt-1 max-w-2xl text-sm text-text-dim">
            Upload your edited video (or tell Hermes on Telegram to grab it from Drive). Hermes transcribes it, writes the titles, description,
            tags, captions and the resource you promised, makes thumbnails and covers, and a reviewer checks every part. It waits as a private
            draft until you press Publish.
          </p>
        </div>
        <Link
          href="/packages/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent-cyan px-3.5 py-2 text-sm font-medium text-bg hover:brightness-110"
        >
          <Plus size={15} /> New upload package
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="panel p-8 text-center space-y-3">
          <Package className="mx-auto text-text-faint" size={28} />
          <p className="font-medium">No packages yet</p>
          <p className="text-sm text-text-dim">Upload your first edited video to get a full YouTube + Instagram package.</p>
        </div>
      ) : (
        <div className="panel divide-y divide-border-subtle overflow-hidden">
          {rows.map((r) => (
            <Link key={r.id} href={`/packages/${r.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-bg-raised/60">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.title}</p>
                <p className="text-xs text-text-dim">
                  {r.format === "short" ? "Short / Reel" : r.format === "long" ? "Long video" : "Video"} ·{" "}
                  {r.platforms.length ? r.platforms.map((p) => (p === "youtube" ? "YouTube" : "Instagram")).join(" + ") : "platforms picked after upload"} ·{" "}
                  {when(r.createdAt)}
                </p>
              </div>
              <StatusBadge status={r.status} label={STATUS_LABEL[r.status] ?? r.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
