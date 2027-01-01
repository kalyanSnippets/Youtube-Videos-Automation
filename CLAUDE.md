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
  (Start New Video, Projects, Upload Packages, Thumbnail Studio), Settings. Dashboard, Idea Lab, Agent Runs and Motion Templates are
  hidden (the routes still exist).
- **Step 1 · Idea & Research: done, and waiting for Kalyan's feedback.**
  - The topic is optional. With no topic, Hermes picks the hottest AI topics.
  - The site searches all of YouTube for that topic over the last 30 days.
  - It keeps the top 5 videos, scored on outlier vs the channel's normal (40%), views/hour (25%),
    reach (20%) and engagement (15%).
  - Hermes writes 3 ideas in Kalyan's style from each video, plus "Market now" with 3 gap ideas.
  - His followed creators appear as a bonus section.
  - Picking an idea brings up "Continue to script?", which goes to `/projects/[id]/script`
    (`/next-step` redirects there).
  - From Telegram: the `start_idea_research` tool, then `get_project`, then `select_idea`.
- **Step 1 is approved. Step 2 · Script is built and waiting for Kalyan's feedback.**
  - Page: `/projects/[id]/script`. Runner: `runners/script-writer.ts`. Prompt: `prompts/src/story/v3.ts`,
    built from Kalyan's canonical guide `docs/SCRIPT_DIRECTOR.md` (Elite Long-Form Script Director v1.1).
    Follow that guide for any script change.
  - Kalyan picks the format (Long, Short or Reel), the video type (Hermes picks by default; tutorial,
    test, news, comparison, explainer, list, GitHub Goldmine, build challenge) and the language (English, Telugu + English mix in English
    letters, or Telugu), plus optional notes.
  - Research first: Hermes checks the facts and exact steps on the web (research model, own system
    prompt via `runAgent`'s `taskKind` / `systemPrompt`) and picks the video type. Facts are VERIFIED,
    CLAIM (developer's claim) or UNSURE. Shown as "Facts Hermes checked".
  - Then it writes, using only the checked facts, with the story style for that video type. It studies
    the reference videos from Step 1 (hook, middle hook, CTA, retention). The result is a detailed,
    talking-to-a-friend teleprompter script. Spoken words only; editing notes per part in `visual`.
  - Long scripts: opening hook → background and main question → 4-6 connected ideas → mid-video rehook
    → mid-video subscribe moment → payoff → ending CTA. Too-short (point-to-point) scripts are sent
    back once.
  - Long scripts are 6-10 minutes by default, longer only when the steps need it.
  - It also gives the video concept, a Freestyle Cue Sheet, production notes and viewer resources.
  - Kalyan's saved Step rules win over the defaults. If he saved Script rules before, "Reset to
    suggested" picks up the new ones.
  - He can rewrite one part with feedback, write it all again, view any version, use the
    teleprompter view, copy it, and approve. Approving doesn't start later steps.
  - Each version is a `scripts` row. `scripts.plan` (jsonb) holds the request, the study and the
    parts. It's added by migration 0020.
  - From Telegram: `write_script`, `get_script`, `rewrite_script_part`, `approve_script`. Hermes
    skill 1.8.0.
- **Upload Packages (Studio → Upload Packages, `/packages`): built, waiting for Kalyan's feedback.**
  - Kalyan gives a finished edited video (chunked admin upload, or a Drive link from Telegram).
  - Pipeline (`apps/web/src/lib/packages/pipeline.ts`, runs on the minute tick, VPS only). Every part
    must score 90+ (`PASS_SCORE`), else it's rewritten up to twice:
    1. ElevenLabs transcript.
    2. Hermes analysis, which also finds the "comment WORD" promises.
    3. Listing plus a resource for each promise. Each resource is a Markdown guide in Kalyan's guide
       format with its own page `/r/<slug>` on aiwithkalyan.com and a PDF (`/r/<slug>/pdf`, playwright-core
       Chromium, installed by deploy.sh). Slugs are planned first so the short YouTube description links
       to them (no steps, commands or prompts in the description). Synced to the `resources` table
       (hidden until approve) by `lib/packages/site-resources.ts`; rendering in `lib/guide-html.ts`.
    4. Scores; parts under 90 are rewritten (up to twice).
    5. 3 thumbnails plus 2 covers (`makeImages`), following Kalyan's Thumbnail Director guide
       (`docs/THUMBNAIL_DIRECTOR.md`): 3 different visual stories (conflict, reveal, transformation, proof, metaphor,
       reaction), bold but true (each backed by a moment in the video), REAL PROOF frames put on as screenshot cards,
       scored with his rubric (story 25, curiosity 25, truth 20, phone 15, design 15; misleading / fake / changed face /
       unreadable = rejected). Study the top videos' thumbnails plus Kalyan's style
       board (`lib/packages/style-board`), plan scenes with tools, find real logos (`logos.ts`:
       simple-icons, else the website icon, drawn as 3D tiles), the AI draws Kalyan in the scene
       (`makeScene`), `checkScene` keeps it only if his face scores ≥ 85. Fallback: AI background plus his
       real cut-out (MediaPipe in the browser, `site_settings.face_cutouts`) plus logos. Words are
       always drawn by the site (`thumbnail-art.ts`, Anton font). Picture models: Settings → AI models
       → Pictures (`generateImageRouted`). Kalyan's choice: only his ChatGPT subscription (Hermes's image tool,
       Codex auth, newest GPT Image engine, highest quality). The paid OpenAI / Gemini API routes are off by
       default and can be added as backups in Settings. The pictures are
       scored (shrunk copies; requests with pictures go to the ChatGPT route first), and one more set is
       made if the best is under 90. If every model refuses the pictures (400 "invalid_params"), `askJson`
       asks again with text only, except where pictures are the point (`needsImages`).
  - Then "Ready for your OK": the pictures are sent to his Telegram as a numbered album
    (`lib/packages/telegram-pictures.ts`). Nothing is uploaded before he OKs them ("thumbnail 2 and cover 1 are
    good" → Hermes calls `approve_upload_package_pictures`, which picks them and approves straight away) or
    approves on the site. Redone pictures are sent again. On approve: upload to YouTube, then
    public or scheduled; the Instagram Reel is posted; the guide pages go live; the resource is saved
    as a planned post. Times show in India time (`indiaTime` in `lib/utils.ts`).
  - Agent side: `packages/agents/src/upload-package.ts`. Table `video_packages` and `package_images`
    (migration 0021); resource guide columns and face cut-outs (migration 0022). Docs:
    `docs/UPLOAD-PACKAGES.md`.
  - Telegram: `make_upload_package`, `get_upload_package` (shows each guide's page and PDF),
    `redo_upload_package_part`, `approve_upload_package`, `retry_upload_package`. Hermes skill 1.11.0.
- **Thumbnail Studio (Studio → Thumbnail Studio, `/thumbnails`): built, waiting for Kalyan's feedback.** Paste any
  YouTube link (+ notes): reads the video (captions for his own videos, YouTube's frame grabs), `analyseVideo`, then
  the shared picture maker `lib/packages/image-maker.ts` (`makeImageSet`, also used by Upload Packages). 3 thumbnails,
  scored, sent to Telegram; download or "Set as YouTube thumbnail" (own videos, only when he presses it). Code
  `lib/thumbnail-studio.ts`, tables `thumbnail_jobs` / `thumbnail_images` (migration 0027). Docs
  `docs/THUMBNAIL-STUDIO.md`. Telegram: `make_thumbnails`, `get_thumbnails`, `redo_thumbnails`,
  `set_youtube_thumbnail`. Hermes skill 1.15.0.
- **Comment bot:** the DM says hello and links to the post's page on the site (view and download there; pasted
  text gets a PDF at `/v/<slug>/pdf`). Per post, "Who gets the resource" = keyword only, emoji-only comments, or
  every comment (`videos.send_to`). Package items can carry the file people download (migration 0023).
  - **Button DM (ManyChat style, built, waiting for Kalyan's feedback):** with "Send a button first" on (Reply messages →
    `templates.igButton`, default on), the private reply is a hello with a button ("Send me the access", payload
    `YAOS_GET:<commentId>`) and no link. The tap comes to the same webhook as a DM event (`parseInstagramButtonTaps`,
    `handleInstagramButtonTaps` in runner.ts). With "Only followers" on, `userFollowsAccount` (`is_user_follow_business`)
    decides: non-followers get the follow ask with "I followed ✅" (`YAOS_CHECK:`), followers (or when Instagram doesn't
    say) get the row's `privateReply` (the normal link DM). Buttons try a button template, then a generic card, then a
    quick reply (the one that worked is saved as `metadata.buttonFormat`); if all are refused the link DM goes out the old
    way. DM events need the Page subscribed (`subscribePageMessaging`, once, `metadata.dmSubscribedAt`) and the app's
    Instagram webhook fields `messages` + `messaging_postbacks` ticked in Meta's dashboard (Kalyan ticked both). Taps are
    read from `entry.messaging` or `changes` (field messages / messaging_postbacks); a short typed DM that matches a button's
    words ("Send me the access") counts as that tap, matched to the person's latest comment by username. Activity has a
    "Button DM check" box: Page DM subscription, last DM event Meta sent (`metadata.lastDmWebhook`), last tap outcome
    (`metadata.lastTap`). Live test (1 Jan): taps DO arrive through the Instagram webhook (the Page subscription fails for
    want of pages_messaging and isn't needed; it stops trying once a DM event has been seen). Answers to a tap (follow ask,
    link) pass `ignorePause`: the person asked, so they go out even while the bot is paused. A failed answer goes on
    `metadata.pendingTaps` and `retryPendingTaps` (start of every `drainInstagramQueue`) tries it each minute for 24 h;
    the last 10 taps are `metadata.tapLog`, listed in the check box. First real viewer (sar.guna_, 1 Jan) got the follow
    ask; their next taps got no answer (most likely the 368 DM block), hence the retry. Matched to a ManyChat creator's
    flow Kalyan showed: the follow ask has two buttons ("Visit Profile" web_url to instagram.com/<account>, "I'm following
    ✅" postback) and repeats the same text; the link goes out as `linkText` with a web_url button (`linkLabel`, first URL
    of the row's privateReply) when the DM is mostly the link, else the full DM as text (`DmButton` in instagram.ts).
  - **Instagram request limit (Meta's #4 / 17 / 613 / 80002 and the spam message):** every Meta Graph call in the app goes
    through `igFetch` (`comment-bot/src/ig-gate.ts`). It reads X-App-Usage / X-Business-Use-Case-Usage on every answer
    (saved as `metadata.igUsage` on the Instagram connection) and, on a limit answer, pauses ALL Instagram calls (reads and
    writes) until Meta's estimated_time_to_regain_access, or 60 min (doubling for repeat hits, up to 6 h)
    (`metadata.rateLimitedUntil`). Replies go through a queue: status `QUEUED` ("Waiting"). Webhook comments are sent at
    once only when the pace allows, else queued; the minute tick (`drainInstagramQueue`) sends 2 a minute 20 s apart
    (1 a minute above 50% usage, 1 every 5 min above 75%, none above 95%), keyword comments first, oldest first.
    A limit hit puts the comment back in the queue (no attempt counted; DM/public reply already sent are never resent).
    Old limit failures are re-queued automatically; queued comments past 6.5 days fail ("Too old"). "Send all" queues
    Instagram comments on the server. **Root cause of #4:** Facebook-login ("unified") connections sent replies with
    the personal login token, which counts against Meta's app-wide limit (200 calls an hour x the app's daily users =
    about 200 for a one-user app). Now replies (DM to `/{page-id}/messages`, public replies, post lookups) go out with
    the linked Facebook Page's token (`getUnifiedPageAccess` via `/me/accounts`, saved as `metadata.pageId/pageToken/
    pageName`, looked up on connect or automatically, retried every 6 h if missing or by "Check again" on Activity; it tries
    `/me/accounts`, then the business portfolios' `owned_pages` / `client_pages`, then the Pages listed in the login's
    `debug_token` granular scopes (its type and permissions go into `pageError`); connect-time lookups pass
    `ignorePause` so a Meta pause can't block them; `instagramAuth` in runner.ts), which
    uses the account's own allowance (private replies 750 an hour), like ManyChat. A rejected Page token falls back to
    the personal token. Activity shows "Sending as Page: …" or a warning with how to share the Page. Hourly cap: 120
    replies an hour when sending as the Page, 40 otherwise (`INSTAGRAM_REPLIES_PER_HOUR` overrides,
    `instagramRepliesLeftThisHour`), shown as "This hour: X of N". Self-tuning: on a limit hit the cap drops to 3/4 of the
    replies sent in the hour before (at least 10, `metadata.learnedCap`), then rises by 5 per clean hour back to the
    normal cap. The hit's reason (message, code, which call, replies that hour) is saved as `metadata.lastLimit` and shown
    in the Paused box. Code 368 (Instagram's spam check): on a public reply it is NOT a pause — public replies switch off
    for 24 h (`metadata.publicRepliesOffUntil`, `InstagramPublicReplyBlocked`) and the DM alone counts as replied; on a DM
    it pauses as usual and also switches public replies off for 24 h. Video sync reads
    Instagram at most every 5 min and only the newest page once the old posts are in; profile stats every 6 h; none of
    them while paused or above 75%. Thumbnails: saved once on the VPS disk (`MEDIA_DIR/thumbs/<video id>`,
    `lib/thumb-cache.ts`) right after the sync, from Instagram's picture server (not the API); `/api/thumb/[id]` serves
    that copy and never calls the Instagram API (expired link and no copy = placeholder until the next sync). The first
    sync after this change re-reads every post once (`sync.igThumbsDone`) to copy all pictures.
    Activity shows "Paused — Instagram limit, resuming at …" with a "Send now" button (`sendQueuedInstagramNow`: ends the
    pause now and drains at the normal pace and cap) and Waiting / Sent / Failed counts. Code `ig-gate.ts`,
    `store.ts`, `runner.ts`.
  - **Full ZIP downloads (built, waiting for Kalyan's feedback):** each post can also have a ZIP up to 500 MB
    (Channel → Videos → edit → Upload ZIP; sent in 8 MB pieces to `/api/videos/[id]/zip`). Drive reels pick up the
    `.zip` in their folder. Files live on the VPS disk (`MEDIA_DIR/downloads`), not the database; viewers get
    "Download ZIP" on `/v/<slug>` (`/v/<slug>/zip`) and `/library/<slug>` (`/library/<slug>/zip`). Code
    `lib/zip-files.ts`, migration 0028.
  - **Big files (up to 500 MB):** a post's guide file, a package item's file and Drive guides over 5 MB go on the VPS
    disk (`MEDIA_DIR/downloads/files/<video|planned|drive-guide>/<id>`) instead of the database, sent from the admin
    in 8 MB pieces to `/api/uploads/<video|planned>/[id]`. 5 MB and under stay in the database. Code `lib/big-files.ts`,
    `lib/upload-pieces.ts` (browser side).
- **Drive videos → Video library: built, waiting for Kalyan's feedback.** Every 12 hours the site reads his
  public Drive folder, pairs each video with its setup guide by name (`R34_Rattle_v2.mp4` +
  `R34_Rattle_setup_guide.pdf`), and copies the guide. New ones wait for his OK at Videos → Drive videos
  (`/videos/drive`), then show on the public `/library` (plays from Drive, guide to read and download).
  Code `lib/drive-videos.ts`, table `drive_videos` (migration 0025). Docs: `docs/DRIVE-VIDEOS.md`.
  Telegram: `list_drive_videos`, `check_drive_videos_now`, `approve_drive_video` (also hide / unapprove /
  rename), `set_drive_folder`.
  - **Reel folders:** the Drive folder can hold one subfolder per reel with the reel, its setup guide and his
    upload package Google Doc (`R34_Rattle_upload_package`, read as Markdown export). The site makes an upload
    package from the doc in **drafts mode** (`video_packages.publish_mode = 'draft'`, `source_doc`): his marked
    title and his text, scored by Hermes, only parts under 90 rewritten (`importListing`). Approving (after the
    Telegram picture OK) saves YouTube as a **Private draft**, turns on the comment bot for the doc's keyword
    (DM = the library page with the guide) and approves the library entry. Instagram has no drafts for apps,
    so the Reel waits for "Post to Instagram" on the package page or `post_upload_package_to_instagram`.
    Migration 0026. Hermes skill 1.14.0.
- **Public site redesign (dark cinematic), built, waiting for Kalyan's feedback.** Every public page (`/`, `/v`, `/r`,
  `/library`, `/privacy`) uses it: `PublicShell` always adds `noir` (`components/public/noir.css` over the Bloom layout
  classes in `bloom.css`), and `PublicHeader` is the floating glass menu bar. Homepage: `app/page.tsx` + `noir-motion.tsx`.
  Follows the project design skills in `.claude/skills` (landing-page-design, redesign-existing-projects, impeccable,
  design-taste-frontend, emil-design-eng; sources in `THIRD_PARTY.md`): Geist only, flat #000/#181818 surfaces,
  white→grey hero heading, one yellow accent, motion on transform/opacity only, reduced motion respected.
- **Step 3: next to build** once Step 2 is approved. The older steps (value gate, references,
  claims, production, assets, publish) still exist in code, but the UI hides them.

## Testing locally
- Start the database: `service postgresql start`. In a fresh container, create the dev role and
  database (`yaos` / `yaos_dev_password` / `yaos_dev`), then run `npx drizzle-kit migrate` in
  `packages/database`.
- Run test scripts from `apps/web/src` so imports resolve, then delete them afterwards:
  ```bash
  node ../../node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs src/zz-test.mts
  ```
- Fake `fetch` for YouTube (googleapis.com) and Hermes (port 8642) to run the flow without real keys.
- Dev server: `npx next dev -p 3100`. Set `APP_SECRET` (at least 16 characters) and `ADMIN_EMAILS`
  first.
- Checks: `npx tsc --noEmit -p .` in each package, then `pnpm -r --if-present test`.
