import Link from "next/link";
import { getProjectDetail } from "@/lib/project-detail";
import { ConfirmForm } from "@/components/confirm-form";
import { deleteProjectAction } from "@/lib/actions/manage";
import { StepBar } from "@/components/project/step-bar";

/** Step by step: Idea & Research, then Script. The older tabs still work by URL but aren't shown. */
export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project } = await getProjectDetail(id);
  const scriptApproved = !["IDEA_RESEARCH", "IDEA_SELECTED", "REFERENCES_ANALYSED", "CLAIMS_VERIFIED", "METHODOLOGY_READY", "SCRIPT_DRAFTED"].includes(project.currentStage);

  return (
    <div className="p-4 sm:p-6 max-w-[1200px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href="/projects" className="text-xs text-text-faint hover:text-text">
            ← Projects
          </Link>
          <h1 className="text-lg sm:text-xl font-semibold truncate">{project.title}</h1>
        </div>
        <ConfirmForm
          action={deleteProjectAction}
          fields={{ id: project.id, redirect: "1" }}
          confirm={`Delete “${project.title}”? Its research and ideas are deleted too. This can't be undone.`}
          label="Delete"
        />
      </div>
      <StepBar projectId={id} ideaPicked={Boolean(project.selectedIdeaId)} scriptApproved={scriptApproved} />
      {children}
    </div>
  );
}
