"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";

/** The journey so far: Idea & Research, then Script. The step whose page is open is highlighted. */
export function StepBar({ projectId, ideaPicked = false, scriptApproved = false }: { projectId?: string; ideaPicked?: boolean; scriptApproved?: boolean }) {
  const path = usePathname() ?? "";
  const steps = [
    { n: 1, label: "Idea & Research", href: projectId ? `/projects/${projectId}/ideas` : undefined, done: ideaPicked, active: !path.endsWith("/script") },
    { n: 2, label: "Script", href: projectId ? `/projects/${projectId}/script` : undefined, done: scriptApproved, active: path.endsWith("/script") },
  ];
  return (
    <ol className="flex items-center gap-2 text-xs sm:text-sm">
      {steps.map((s, i) => (
        <li key={s.n} className="flex items-center gap-2">
          {i > 0 && <ArrowRight size={14} className="text-text-faint" />}
          <MaybeLink href={s.href}>
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 ${
                s.active ? "border-accent-cyan bg-accent-cyan/10 text-accent-cyan" : s.done ? "border-status-success/50 text-status-success" : "border-border text-text-faint"
              }`}
            >
              <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] font-semibold ${s.active ? "bg-accent-cyan text-bg" : "bg-bg-raised"}`}>{s.done ? "✓" : s.n}</span>
              {s.label}
            </span>
          </MaybeLink>
        </li>
      ))}
    </ol>
  );
}

function MaybeLink({ href, children }: { href?: string; children: React.ReactNode }) {
  return href ? <Link href={href}>{children}</Link> : <>{children}</>;
}
