import Link from "next/link";
import { eq } from "drizzle-orm";
import { FileText } from "lucide-react";
import { db, schema } from "@yaos/database";

export const dynamic = "force-dynamic";

/** Step 2 (Script) is built next, once Step 1 is signed off. For now: the pick is saved and shown here. */
export default async function NextStepPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [idea] = await db.select().from(schema.videoIdeas).where(eq(schema.videoIdeas.projectId, id)).then((rows) => rows.filter((r) => r.isSelected));

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-accent-cyan/15 text-accent-cyan">
        <FileText size={26} />
      </span>
      <h2 className="text-xl font-semibold">Step 2 · Script</h2>
      {idea ? (
        <div className="panel p-5 text-left space-y-1.5">
          <p className="text-xs uppercase tracking-wide text-text-faint">Your idea</p>
          <p className="font-semibold">{idea.workingTitle}</p>
          <p className="text-sm italic text-text-dim">“{idea.hook}”</p>
          {idea.referenceCreator && (
            <p className="text-xs text-text-faint">
              Based on {idea.referenceCreator}
              {idea.referenceVideoUrl && (
                <>
                  {" · "}
                  <a href={idea.referenceVideoUrl} target="_blank" rel="noreferrer" className="text-accent-cyan hover:underline">
                    reference video
                  </a>
                </>
              )}
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-text-dim">No idea picked yet.</p>
      )}
      <p className="text-sm text-text-dim">
        Your pick is saved. Script generation is the next step we build together, once you&apos;re happy with Idea &amp; Research.
      </p>
      <Link href={`/projects/${id}/ideas`} className="inline-block rounded-lg border border-border px-4 py-2 text-sm text-text-dim hover:text-text">
        ← Back to ideas
      </Link>
    </div>
  );
}
