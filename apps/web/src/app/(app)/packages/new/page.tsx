import Link from "next/link";
import { loadFaces } from "@/lib/packages/faces";
import { DriveForm, Uploader } from "./uploader";
import { FacePhotos } from "../face-photos";

export const dynamic = "force-dynamic";
export const metadata = { title: "New upload package" };

export default async function NewPackagePage() {
  const faces = await loadFaces().catch(() => []);
  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-3xl">
      <div>
        <Link href="/packages" className="text-sm text-text-dim hover:text-text">← Upload Packages</Link>
        <h1 className="mt-2 text-xl font-semibold">New upload package</h1>
        <p className="mt-1 text-sm text-text-dim">
          Give Hermes your finished, edited video. You&apos;ll get the full package back for review in about 5–15 minutes. Nothing is published until
          you press Publish.
        </p>
      </div>

      <Uploader />

      <details className="panel p-5">
        <summary className="cursor-pointer font-medium">Or use a Google Drive link</summary>
        <p className="mt-2 text-sm text-text-dim">
          Share the file in Drive as &ldquo;Anyone with the link&rdquo;, then paste the link. From Telegram you can just tell Hermes:
          &ldquo;make an upload package from this Drive link …&rdquo;
        </p>
        <DriveForm />
      </details>

      <FacePhotos initial={faces.map((f) => f.photo)} initialCutouts={faces.map((f) => f.cutout)} compact={faces.length >= 3 && faces.every((f) => f.cutout)} />
    </div>
  );
}
