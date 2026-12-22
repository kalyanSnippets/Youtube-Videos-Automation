# Upload Packages: edited video → reviewed YouTube + Instagram package → publish

You give the app your **finished, edited video**. Hermes turns it into everything you need to post it,
every part is scored (it must reach 90+, or Hermes rewrites it), and it waits for your OK. Nothing is uploaded to
YouTube or Instagram until you press **Approve &
publish** (or tell Hermes "publish it").

```
Video (admin upload or Drive link on Telegram)
  → transcript (ElevenLabs)
  → Hermes watches it: summary, chapters, every "comment WORD" promise
  → each promise gets its own page on aiwithkalyan.com (/r/<name>, with a PDF download), hidden until you approve
  → Hermes writes: 5 titles, a SHORT description (hook, links to those pages, chapters), tags, hashtags,
    pinned comment, Instagram caption, cover text
  → Hermes writes the resource for each promise (exactly what you promised) as a step-by-step guide
  → every part is scored against the transcript; anything under 90 is rewritten (up to twice) and scored again
  → thumbnails (docs/THUMBNAIL_DIRECTOR.md): reads the video, plans 3 different visual stories that the video backs
    up (conflict, reveal, transformation, proof, metaphor, reaction), puts real proof frames on as screenshot cards,
    studies the top videos on the topic, finds the real tool logos, draws you in a scene with
    them (ChatGPT images), throws away any picture where your face changed; scores them with your rubric (story, curiosity, truth,
    phone, design; misleading or fake = rejected) and makes one more set if the best is under 90
  → Telegram: the thumbnails and covers as a numbered album, "ready for your OK" (nothing is uploaded yet).
    Reply to Hermes with the ones you like ("thumbnail 2 and cover 1 are good") and it uploads straight away
    (approve_upload_package_pictures), or say what to change and new pictures are sent
You: edit anything, "redo with feedback", pick another picture → Approve & publish
  → the video uploads to YouTube and goes public (or scheduled), the Reel is posted, the guide pages go live on the website
```

Admin: **Studio → Upload Packages** (aiwithkalyan.com/packages). Telegram: send Hermes the Drive link and
say "make the upload package".

## One-time setup (about 15 minutes)

Do these on the VPS (Hostinger → VPS → Browser terminal).

1. **ffmpeg** (cuts the audio and takes frames from the video):
   ```bash
   apt install -y ffmpeg
   ```
2. **ElevenLabs key** (the transcript). In ElevenLabs: Profile → API keys → Create. Then:
   ```bash
   nano /srv/kalyan-os/.env
   ```
   Add a line `ELEVENLABS_API_KEY=` followed by the key, save (Ctrl+O, Enter, Ctrl+X), then:
   ```bash
   systemctl restart kalyan-os
   ```
   Settings shows "(set ✓)" under your face photos when it's working.
3. **Hermes makes the pictures with your ChatGPT subscription.** Sign Hermes in to ChatGPT (skip if you
   already use the ChatGPT models in Settings → AI models) and choose it for images:
   ```bash
   hermes auth add openai-codex
   ```
   ```bash
   hermes tools
   ```
   In `hermes tools` pick **Image Generation → OpenAI (Codex auth)**. (Hermes from Hostinger's Docker
   template: put `docker exec -it <hermes container name>` in front of both commands.)
   If a package says *"Krea gateway rejected charge authorization (HTTP 402)"*, Hermes is still set to
   Krea: run `hermes tools` again and pick OpenAI (Codex auth).
   **Backups (optional).** Settings → AI models → *Pictures* sets the order: Hermes first, then the
   OpenAI images API (needs `OPENAI_API_KEY`) and Gemini images (needs `GEMINI_API_KEY`) in the VPS env
   file. A backup is only used when the one before it fails.
4. **Your face photos.** Settings → *Your face photos for thumbnails*: add 3–5 clear photos (different
   angles and big expressions: shocked, smiling, pointing; good light). iPhone HEIC photos work in any browser. Keep the Settings page open for
   a few seconds after adding: your browser cuts you out of each photo (shown on a checkerboard). The
   cut-outs are used when the AI scene can't be used.
5. **Instagram posting permission.** Reels are posted by the app, which needs one more permission
   (`instagram_business_content_publish`). Open Comment Bot → Setup and **reconnect Instagram** once.
   If you connect through a Facebook login configuration, add the Instagram content publishing
   permission to that configuration in the Meta developer dashboard first.
6. **PDF guides.** `deploy.sh` installs the small browser that makes the PDFs the first time it runs.
   Until it's there, *Download PDF* opens the page's print view instead (Save as PDF works there too).
7. YouTube needs nothing new: the existing connection can already upload and set thumbnails. (Custom
   thumbnails need a phone-verified YouTube channel.)

## Good to know

- **Thumbnails.** For each picture Hermes plans a creative scene (e.g. a tug of war between two tool
  logos), using the real logos (from the open brand-icon library, else the tool's website icon) and
  your face photos. A second check compares the face with your photos: below 85/100 the picture is
  thrown away and drawn again; if it fails twice, the site builds it from your real cut-out photo, the
  3D logos and the words instead. The words are always added by the site (clean, never misspelled).
  Each picture's notes say how it was made. Add `YOUTUBE_API_KEY` so it can study the top videos.
- **Guides.** Each guide follows your guide format (What is it, How it works, What you need, Install,
  Use it, Tips, checklist, Links) and opens at aiwithkalyan.com/r/<name> with a PDF button. You can see
  it while it's hidden (you're signed in). Deleting a package removes its hidden pages.

- **YouTube "locked as private".** Google only lets *audited* apps make uploaded videos public. Until
  your Google Cloud project passes the YouTube API audit, an uploaded video can stay private after you
  approve. The package page then says so: open it in YouTube Studio and press **Public** (title,
  description, tags and thumbnail are already there). To remove this step, apply for the audit:
  Google's "YouTube API Services – Audit and Quota Extension" form.
- **YouTube quota.** Each upload uses about 1,600 of the default 10,000 daily units, so about 5 uploads a
  day. It resets at midnight Pacific time.
- **Instagram has no drafts** through apps. The Reel is only created when you approve. Scheduling is
  YouTube only; the Reel goes up when you approve.
- **Long videos** go to YouTube only by default; vertical videos up to 3 minutes go to YouTube Shorts and
  Instagram Reels. Change it with the "Post on" boxes.
- **The pinned comment** has to be posted and pinned by you (YouTube doesn't let apps pin).
- **Files.** Videos are kept on the VPS (apps/web/.media, or MEDIA_DIR) and deleted 7 days after
  publishing. Upload limit: 12 GB.
- **If a step fails**, it retries twice by itself (2 minutes apart), then stops and tells you on Telegram.
  Fix the cause (e.g. share the Drive file, add a key) and press **Try again**.
