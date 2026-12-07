# Upload Packages: edited video → reviewed YouTube + Instagram package → publish

You give the app your **finished, edited video**. Hermes turns it into everything you need to post it,
every part is scored (it must reach 90+, or Hermes rewrites it), and it waits for your OK. Nothing is uploaded to
YouTube or Instagram until you approve. Nothing goes public until you press **Approve &
publish** (or tell Hermes "publish it").

```
Video (admin upload or Drive link on Telegram)
  → transcript (ElevenLabs)
  → Hermes watches it: summary, chapters, every "comment WORD" promise
  → Hermes writes: 5 titles, description, tags, hashtags, pinned comment, Instagram caption, cover text
  → Hermes writes the resource for each promise (exactly what you promised)
  → every part is scored against the transcript; anything under 90 is rewritten (up to twice) and scored again
  → Hermes makes 3 thumbnails + 2 Instagram covers with your face (ChatGPT images); ChatGPT scores them and
    makes one more set if the best is under 90
  → Telegram: "ready for your OK" (nothing uploaded yet)
You: edit anything, "redo with feedback", pick another picture → Approve & publish
  → the video uploads to YouTube and goes public (or scheduled), the Reel is posted, the resource is saved
    for the comment bot and the website. The description gets the link to the video's page on
    aiwithkalyan.com (never a direct link to the resource).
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
4. **Your face photos.** Settings → *Your face photos for thumbnails*: add 3–5 clear photos (different
   angles and expressions, good light).
5. **Instagram posting permission.** Reels are posted by the app, which needs one more permission
   (`instagram_business_content_publish`). Open Comment Bot → Setup and **reconnect Instagram** once.
   If you connect through a Facebook login configuration, add the Instagram content publishing
   permission to that configuration in the Meta developer dashboard first.
6. YouTube needs nothing new: the existing connection can already upload and set thumbnails. (Custom
   thumbnails need a phone-verified YouTube channel.)

## Good to know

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
