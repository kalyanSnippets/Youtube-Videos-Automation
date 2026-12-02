import Link from "next/link";
import { Sparkles, Youtube, TrendingUp, Lightbulb } from "lucide-react";
import { db, ensureSchemaPatches } from "@yaos/database";
import { loadStepRules } from "@yaos/agents";
import { createProject } from "@/lib/actions/projects";
import { SubmitButton } from "./submit-button";
import { StepBar } from "@/components/project/step-bar";

// createProject starts the research in the background via after(); this lets that work keep running.
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export default async function NewVideoPage() {
  await ensureSchemaPatches();
  const rules = await loadStepRules(db);
  const creators = rules.competitors;

  return (
    <div className="p-4 sm:p-8 max-w-4xl mx-auto space-y-6">
      <StepBar current={1} />

      <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-accent-cyan/15 via-bg-raised to-accent-purple/15 p-6 sm:p-10">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-accent-cyan/20 blur-3xl" />
        <div className="relative space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-cyan/40 bg-accent-cyan/10 px-3 py-1 text-xs font-medium text-accent-cyan">
            <Sparkles size={13} /> Step 1 · Idea &amp; Research
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold leading-tight">What should your next video be?</h1>
          <p className="text-sm sm:text-base text-text-dim max-w-2xl">
            Hermes reads what the AI creators you follow posted in the last 14 days, finds each one&apos;s breakout video, checks the market right now,
            and gives you 3 ideas per creator in your style. Pick one and we move to the script.
          </p>

          <form action={createProject} className="space-y-3 pt-2">
            <input
              name="seedIdea"
              placeholder="Optional focus, e.g. “Claude Code for beginners” or “AI agents for small business”"
              className="w-full rounded-xl border border-border bg-bg/80 px-4 py-3 text-sm outline-none focus:border-accent-cyan"
            />
            <SubmitButton />
          </form>
          <p className="text-xs text-text-faint">Takes 1–3 minutes. You can also say “start idea research” to your Hermes bot on Telegram.</p>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <How icon={<Youtube size={16} />} title="Creators' breakouts" text="Each creator's biggest video of the last 14 days, against their own normal." />
        <How icon={<TrendingUp size={16} />} title="Market now" text="What's moving in AI this week, and 3 gaps nobody has covered well." />
        <How icon={<Lightbulb size={16} />} title="3 ideas per creator" text="Each reference turned into 3 videos in your style. Pick one." />
      </div>

      <section className="panel p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">Creators Hermes watches ({creators.length}{rules.discoverExtra ? ` + ${rules.discoverExtra} it finds` : ""})</h2>
          <Link href="/settings/rules#ideas" className="text-xs text-accent-cyan hover:underline">
            Edit list
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {creators.map((c) => (
            <span key={c.name} className="rounded-full border border-border bg-bg-raised px-3 py-1 text-xs">
              {c.name}
              {c.handle && <span className="text-text-faint"> {c.handle.replace(/^@?/, "@")}</span>}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}

function How({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="panel p-4 space-y-1.5">
      <div className="flex items-center gap-2 text-accent-cyan">
        {icon}
        <span className="text-sm font-semibold text-text">{title}</span>
      </div>
      <p className="text-xs text-text-dim">{text}</p>
    </div>
  );
}
