"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

type Theme = "light" | "dark" | "auto";
const OPTIONS: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "auto", label: "Auto (follow this device)", icon: Monitor },
];

/** Light / Dark / Auto switch for the admin. Saved in this browser only. */
export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("auto");
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    setTheme(t === "light" || t === "dark" ? t : "auto");
  }, []);

  const pick = (t: Theme) => {
    setTheme(t);
    const root = document.documentElement;
    try {
      if (t === "auto") localStorage.removeItem("theme");
      else localStorage.setItem("theme", t);
    } catch {
      /* private window: the choice just lasts for this page */
    }
    if (t === "auto") delete root.dataset.theme;
    else root.dataset.theme = t;
  };

  return (
    <div role="radiogroup" aria-label="Colour theme" className={cn("inline-flex rounded-lg border border-border bg-bg p-0.5", className)}>
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          aria-label={label}
          title={label}
          onClick={() => pick(value)}
          className={cn(
            "grid h-7 w-8 place-items-center rounded-md transition",
            theme === value ? "bg-bg-raised text-text shadow-sm" : "text-text-faint hover:text-text",
          )}
        >
          <Icon size={14} />
        </button>
      ))}
    </div>
  );
}
