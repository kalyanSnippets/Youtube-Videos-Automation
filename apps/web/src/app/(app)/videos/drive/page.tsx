import Link from "next/link";
import { driveSettings, folderUrl, listDriveVideos, CHECK_EVERY_MS } from "@/lib/drive-videos";
import { indiaTime } from "@/lib/utils";
import { zipSizeText } from "@/lib/zip-sizes";
import { CheckNowForm, DriveVideoForm, FolderForm } from "./forms";

export const dynamic = "force-dynamic";

const STATUS = {
  new: { label: "Waiting for your OK", cls: "bg-status-warning/10 text-status-warning border-status-warning/30" },
  approved: { label: "✓ On the website", cls: "bg-status-success/10 text-status-success border-status-success/30" },
  hidden: { label: "Hidden", cls: "bg-bg-raised text-text-dim border-border" },
} as const;

export default async function DriveVideosPage() {
  const [{ folderId, checkedAt }, videos] = await Promise.all([driveSettings(), listDriveVideos().catch(() => [])]);
  const order = { new: 0, approved: 1, hidden: 2 } as Record<string, number>;
  const sorted = [...videos].sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3));
  const next = checkedAt ? new Date(checkedAt.getTime() + CHECK_EVERY_MS) : null;

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-4xl">
      <div>
        <Link href="/videos" className="text-sm text-text-dim hover:text-text">← Videos & prompts</Link>
        <h1 className="mt-2 text-xl font-semibold">Drive videos</h1>
        <p className="mt-1 text-sm text-text-dim">
          Every 12 hours the site checks your Google Drive folder. Each new video is paired with its setup guide by file name (for example{" "}
          <span className="font-mono text-[12px]">R34_Rattle_v2.mp4</span> + <span className="font-mono text-[12px]">R34_Rattle_setup_guide.pdf</span>) and
          waits here for your OK. Approved videos appear in the <a href="/library" target="_blank" className="text-accent-cyan">Video library ↗</a> on your
          website, with the guide to read and download.
        </p>
      </div>

      <section className="panel p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm">
            Folder:{" "}
            <a href={folderUrl(folderId)} target="_blank" rel="noopener" className="text-accent-cyan break-all">
              {folderUrl(folderId)} ↗
            </a>
          </p>
          <CheckNowForm />
        </div>
        <p className="text-xs text-text-dim">
          {checkedAt ? `Last checked ${indiaTime(checkedAt)}. Next check around ${indiaTime(next!)}.` : "Not checked yet. It's checked within a minute of this update going live."}{" "}
          The folder must be shared as &ldquo;Anyone with the link: Viewer&rdquo;.
        </p>
        <details className="text-xs">
          <summary className="cursor-pointer text-text-dim hover:text-text">Use a different folder</summary>
          <FolderForm current={folderUrl(folderId)} />
        </details>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Videos found ({videos.length})</h2>
        {sorted.length === 0 && <p className="panel p-5 text-sm text-text-dim">Nothing found yet. Put a video and its guide in the folder, then press “Check Drive now”.</p>}
        {sorted.map((v) => {
          const st = STATUS[v.status as keyof typeof STATUS] ?? STATUS.new;
          return (
            <div key={v.id} className="panel p-4 space-y-3">
              <div className="flex gap-3">
                <a href={`https://drive.google.com/file/d/${v.driveFileId}/view`} target="_blank" rel="noopener" className="shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/library/${v.slug}/thumb`} alt="" className="h-24 w-24 rounded-lg object-cover bg-bg-raised" />
                </a>
                <div className="min-w-0 flex-1 space-y-1">
                  <span className={`badge border ${st.cls}`}>{st.label}</span>
                  <p className="text-xs text-text-dim break-all">🎬 {v.fileName}</p>
                  <p className="text-xs break-all">
                    {v.guideName ? (
                      <a href={`/library/${v.slug}/guide`} target="_blank" className="text-accent-cyan">📄 {v.guideName} ↗</a>
                    ) : (
                      <span className="text-status-warning">No guide found yet (name it like the video, ending in _setup_guide.pdf)</span>
                    )}
                  </p>
                  {v.zipName && (
                    <p className="text-xs break-all">
                      <a href={`/library/${v.slug}/zip`} className="text-accent-cyan">🗂️ {v.zipName}{v.zipSize ? ` (${zipSizeText(v.zipSize)})` : ""} ↓</a>
                    </p>
                  )}
                  {v.videoPackageId ? (
                    <p className="text-xs">
                      <a href={`/packages/${v.videoPackageId}`} className="text-accent-cyan">📦 Upload package (YouTube + Instagram) →</a>
                    </p>
                  ) : v.packageFileName ? null : (
                    <p className="text-[11px] text-text-faint">No upload package doc in its folder, so no YouTube / Instagram package.</p>
                  )}
                  <p className="text-[11px] text-text-faint">Found {indiaTime(v.createdAt)}</p>
                </div>
              </div>
              <DriveVideoForm video={{ id: v.id, title: v.title, summary: v.summary, status: v.status, slug: v.slug }} />
            </div>
          );
        })}
      </section>
    </div>
  );
}
