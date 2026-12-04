/** The AI with Kalyan logo (uploaded logo, else YouTube profile picture, else "AK"); see /api/logo. */
export function SiteLogo({ size = 28, className = "", tone = "admin" }: { size?: number; className?: string; tone?: "admin" | "public" }) {
  const base = tone === "public" ? "rounded-[10px] bg-[var(--color-paper-3)] shadow-[0_0_0_1px_var(--shade-1)]" : "rounded-lg bg-bg-raised";
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/api/logo" alt="AI with Kalyan" width={size} height={size} className={`shrink-0 object-cover ${base} ${className}`} style={{ width: size, height: size }} />;
}
