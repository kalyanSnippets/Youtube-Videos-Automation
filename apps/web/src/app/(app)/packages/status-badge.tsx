import { cn } from "@/lib/utils";

const TONE: Record<string, string> = {
  ready: "bg-accent-cyan/10 text-accent-cyan border-accent-cyan/30",
  published: "bg-status-success/10 text-status-success border-status-success/30",
  failed: "bg-status-danger/10 text-status-danger border-status-danger/30",
  waiting_file: "bg-bg-raised text-text-dim border-border",
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  const working = !TONE[status];
  return (
    <span className={cn("badge border", TONE[status] ?? "bg-status-info/10 text-status-info border-status-info/30")}>
      {working && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" aria-hidden />}
      {label}
    </span>
  );
}
