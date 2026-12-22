# Thumbnail Studio

Studio → Thumbnail Studio (`/thumbnails`). Paste any YouTube link (and optional notes) and get 3 thumbnail
concepts made with Kalyan's Thumbnail Director guide (`docs/THUMBNAIL_DIRECTOR.md`), the same picture maker as
Upload Packages (`apps/web/src/lib/packages/image-maker.ts`).

## How it works (runs on the minute tick, VPS only)
1. **Reading the video:** YouTube details (title, description, length) through the connected YouTube account
   (or `YOUTUBE_API_KEY`). The captions are read when it's a video on his own channel (captions.download needs
   the owner); other videos use the title, description and his notes. Real frames come from YouTube's own frame
   grabs (`i.ytimg.com/vi/<id>/hq1-3.jpg`, about 25/50/75% in, black bars cut).
2. **Understanding it:** `analyseVideo` (same as packages).
3. **Making the thumbnails:** `makeImageSet`: 3 different visual stories, bold but true, real logos, his face (AI
   scene kept only with the face check, else his real cut-out), proof frames as screenshot cards, scored with his
   rubric. One more set when the best is under 90.
4. **Ready:** the new pictures go to Telegram as a numbered album. On the page they're side by side with the
   score, concept and reviewer's notes. **Download**, or **Set as YouTube thumbnail** (only his own videos; asks
   first). "Make new ones" takes feedback.

Pictures come from his ChatGPT subscription through Hermes (Settings → AI models → Pictures).

## Telegram (Hermes skill 1.15.0)
`make_thumbnails` (link + notes), `get_thumbnails` (progress, numbered thumbnails), `redo_thumbnails` (feedback),
`set_youtube_thumbnail` (PUBLIC: only when he clearly says so).

Code: `lib/thumbnail-studio.ts`, `lib/actions/thumbnail-studio.ts`, `app/(app)/thumbnails`. Tables
`thumbnail_jobs`, `thumbnail_images` (migration 0027).
