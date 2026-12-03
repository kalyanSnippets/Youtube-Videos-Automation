# AI with Kalyan OS: context for Claude

Admin portal plus public site (aiwithkalyan.com) for the "AI with Kalyan" YouTube channel and the
@ai_with_kalyan Instagram account. It runs on a Hostinger VPS behind Traefik, with Hermes (Kalyan's own
agent) in Docker on the same server. See docs/HOSTINGER.md, docs/HERMES.md, docs/DEPLOYMENT.md.

## How Kalyan works
- **One step at a time.** Build one step of the new-video flow, let Kalyan try it on the live site,
  and only move on once he says he's happy with it. Ask questions (with options) before big changes.
- **All AI work goes through Hermes**, using the model set in Settings → AI models, with backup models
  if the main one fails or hits its limit. Hermes is also his Telegram bot, through the MCP tools in
  `apps/web/src/lib/mcp/tools.ts`, and its skill is `apps/web/src/lib/hermes-skill.ts`. Bump the skill's
  version when it changes, then he reinstalls it.
- Plain, simple English in the UI and in replies. Never ask for secrets in chat. Keys live in the
  VPS env file.
- Push only to the working branch. No PR unless asked.

## Repo map (pnpm monorepo)
- `apps/web`: Next.js 15 App Router (admin under `src/app/(app)`, server actions in `src/lib/actions`).
- `packages/agents`:
  - `runAgent` (`run-agent.ts`) routes through Hermes and adds the Step rules to the prompt.
  - Steps in `steps.ts`, research in `runners/idea-research.ts`, the YouTube search and scoring in
    `competitor-watch.ts`, Step rules in `step-rules.ts`, model routes and backups in `routes.ts`.
- `packages/ai-providers`: Hermes provider (detects "usage limit" answers), and `generateRouted`,
  which tries the main model, then the backups, then direct API keys.
- `packages/agent-schemas` (zod), `packages/prompts` (versioned prompts), `packages/database`
  (Drizzle).
- **Schema changes:**
  1. Generate the migration with drizzle-kit and make it idempotent.
  2. Add it to `packages/database/src/patches.ts`: the `PATCHES` array plus the `MIGRATIONS` hash,
     newest first.
  3. Copy it to `netlify/database/migrations`.
  4. Run `node scripts/build-supabase-sql.mjs`.

## Current state (Dec 2026)
- **Menu:** Mission Control, Channel (Videos, Comment Bot, Analytics, Subscribers), Studio
  (Start New Video, Projects), Settings. Dashboard, Idea Lab, Agent Runs and Motion Templates are
  hidden (the routes still exist).
- **Step 1 · Idea & Research: done, and waiting for Kalyan's feedback.**
  - The topic is optional. With no topic, Hermes picks the hottest AI topics.
  - The site searches all of YouTube for that topic over the last 30 days.
  - It keeps the top 5 videos, scored on outlier vs the channel's normal (40%), views/hour (25%),
    reach (20%) and engagement (15%).
  - Hermes writes 3 ideas in Kalyan's style from each video, plus "Market now" with 3 gap ideas.
  - His followed creators appear as a bonus section.
  - Picking an idea brings up "Continue to script?", which goes to `/projects/[id]/next-step`
    (a placeholder for now).
  - From Telegram: the `start_idea_research` tool, then `get_project`, then `select_idea`.
- **Step 2 · Script: next to build** once Step 1 is approved. The older steps (value gate,
  references, claims, script, production, assets, publish) still exist in code, but the UI hides them.

## Testing locally
- Start the database: `service postgresql start`.
- Run test scripts from `apps/web/src` so imports resolve, then delete them afterwards:
  ```bash
  npx tsx src/zz-test.mts
  ```
- Fake `fetch` for YouTube (googleapis.com) and Hermes (port 8642) to run the flow without real keys.
- Dev server: `npx next dev -p 3100`. Set `APP_SECRET` (at least 16 characters) and `ADMIN_EMAILS`
  first.
- Checks: `npx tsc --noEmit -p .` in each package, then `pnpm -r --if-present test`.
