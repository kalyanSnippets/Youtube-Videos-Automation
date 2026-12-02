import Link from "next/link";
import { ArrowRight } from "lucide-react";

/** The 2-step journey for now: Idea & Research, then Script. */
export function StepBar({ current, projectId }: { current: 1 | 2; projectId?: string }) {
  const steps = [
    { n: 1, label: "Idea & Research", href: projectId ? `/projects/${projectId}/ideas` : undefined },
    { n: 2, label: "Script", href: undefined, soon: true },
  ];
  return (
    <ol className="flex items-center gap-2 text-xs sm:text-sm">
      {steps.map((s, i) => {
        const done = s.n < current;
        const active = s.n === current;
        const body = (
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 ${
              active ? "border-accent-cyan bg-accent-cyan/10 text-accent-cyan" : done ? "border-status-success/50 text-status-success" : "border-border text-text-faint"
            }`}
          >
            <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] font-semibold ${active ? "bg-accent-cyan text-bg" : "bg-bg-raised"}`}>{done ? "✓" : s.n}</span>
            {s.label}
            {s.soon && !active && <span className="text-[10px] uppercase tracking-wide opacity-70">next</span>}
          </span>
        );
        return (
          <li key={s.n} className="flex items-center gap-2">
            {i > 0 && <ArrowRight size={14} className="text-text-faint" />}
            {s.href ? <Link href={s.href}>{body}</Link> : body}
          </li>
        );
      })}
    </ol>
  );
}
