import { redirect } from "next/navigation";

/** Old link from Step 1's "Continue to script": Step 2 lives at /script now. */
export default async function NextStepPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/projects/${id}/script`);
}
