import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { approvedDriveVideos } from "@/lib/drive-videos";
import { getPublicSettings } from "@/lib/public-data";
import { PublicFooter, PublicHeader, PublicShell } from "@/components/public/site-chrome";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Video library", description: "Every video with its free setup guide: watch it, then follow the steps." };
export const viewport: Viewport = { themeColor: "#000000" };

/** Approved videos from the Drive folder, each with its setup guide. */
export default async function LibraryPage() {
  const [settings, videos] = await Promise.all([getPublicSettings(), approvedDriveVideos()]);
  return (
    <PublicShell>
      <PublicHeader settings={settings} current="library" />
      <main className="flex-1">
        <div className="bl-container space-y-8 pt-8 sm:pt-12">
          <div className="max-w-[44rem] space-y-3">
            <h1 className="text-[clamp(2rem,4vw,3rem)] leading-[1.05]">Video library</h1>
            <p className="bl-body text-[1.0625rem]">Watch the video, then follow its free setup guide step by step. You can read every guide here or download it.</p>
          </div>
          {videos.length === 0 ? (
            <p className="bl-body">New videos are on the way. Check back soon.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
              {videos.map((v) => (
                <li key={v.id}>
                  <Link href={`/library/${v.slug}`} className="group block space-y-3">
                    <div className="bl-stage relative aspect-[9/16] overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/library/${v.slug}/thumb`} alt="" loading="lazy" className={`absolute inset-0 h-full w-full ${v.portrait ? "object-cover" : "object-contain"}`} />
                      <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-[0.75rem] font-medium text-white">▶ Watch{v.guideName ? " + guide" : ""}</span>
                    </div>
                    <p className="text-[1rem] font-medium leading-snug group-hover:underline">{v.title}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
      <PublicFooter settings={settings} />
    </PublicShell>
  );
}
