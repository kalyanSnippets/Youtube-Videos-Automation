import { HERMES_SKILL } from "@/lib/hermes-skill";

export const dynamic = "force-static";

/** The Hermes skill for AI with Kalyan OS. No secrets in it; install with hermes skills install <this URL>. */
export function GET() {
  return new Response(HERMES_SKILL, { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=600" } });
}
