# Moving aiwithkalyan.com from Netlify to your Hostinger VPS

**The short version:** your website moves onto the same Hostinger VPS that runs Hermes. Your
database (Supabase), your domain, Google sign-in, YouTube, Instagram and Hermes all stay exactly
as they are. Visitors won't notice anything, except that the site gets faster.

```
Before:  visitors ─▶ Netlify ─────────────▶ Supabase (Singapore)
After:   visitors ─▶ your Hostinger VPS ──▶ Supabase (Singapore)
                     (website + admin + comment bot jobs + Hermes, all on one server)
```

**What you get by moving**
- No 10-second limit: the comment bot can reply to 20 comments a minute instead of 3, and long
  AI jobs (Start New Video) just run.
- Faster admin pages if your VPS is in Asia, close to your database.
- One server for everything you pay for already.

**What you take on:** the VPS is yours to look after (updates are automatic, see Part 6).

Time: about 45 minutes, plus up to an hour for the domain switch to spread. **Netlify keeps
running until the very last step**, so nothing breaks while you set up, and you can switch back in
minutes.

---

## Part 1. Check your VPS (2 minutes)

hPanel → **VPS** → your server → **Overview**:
- **Operating system:** Ubuntu 22.04 or 24.04. This is the same server as Hermes; that's fine.
  KVM 2 (2 CPU, 8 GB memory) is plenty for both.
- **Server location:** if it's in Asia (e.g. India, Singapore, Malaysia), your admin pages will
  be noticeably faster because your database is in Singapore.
- **IP address:** note it down (looks like `203.0.113.25`).

## Part 2. Copy your settings from Netlify (10 minutes)

Netlify → your site → **Site configuration → Environment variables**. Click each variable and copy
its value somewhere safe for the next step (a private note, **not** a chat). You need:

| Setting | Required? |
|---|---|
| `DATABASE_URL`, `APP_SECRET`, `ADMIN_EMAILS`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Yes |
| `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `INSTAGRAM_WEBHOOK_VERIFY_TOKEN`, `META_LOGIN_CONFIG_ID` | Yes (Instagram) |
| `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | The ones you have |
| `HERMES_MCP_TOKEN` | Yes (Hermes) |
| Anything else you added yourself (e.g. `YOUTUBE_API_KEY`, `TAVILY_API_KEY`) | If you have it |

`SITE_URL` is already filled in for you (`https://aiwithkalyan.com`).

## Part 3. Install the site on the VPS (20 minutes, mostly waiting)

1. hPanel → VPS → **Browser terminal**. You're `root` (if the prompt says `hermes@`, type `exit`).
2. Copy and run these two lines:
   ```bash
   curl -fsSL https://raw.githubusercontent.com/kalyanSnippets/Youtube-Videos-Automation/claude/sleepy-allen-1gvwaq/deploy/hostinger/setup.sh -o setup.sh
   bash setup.sh
   ```
3. The script works through 8 steps by itself. It stops once to open your **settings file**:
   - Paste each value from Part 2 after its `=`. Example: `APP_SECRET=k3J9...`
   - No spaces around `=` and no quotes.
   - Save: **Ctrl+O**, **Enter**, then **Ctrl+X**.
4. The last step builds the site (2–5 minutes). It ends with **✓ AI with Kalyan OS is running on
   this server** and shows your server's IP address.

Problem? Copy the last 20 lines of the terminal and send them to me.

## Part 4. Point your domain to the VPS (5 minutes + waiting)

Your domain's DNS is currently managed by **Netlify DNS**. The simplest switch is to change two
records there.

1. Netlify → **Domains** (team menu) → **aiwithkalyan.com** → **DNS settings**.
   **Take a screenshot of the record list first**, so you can undo this if needed.
2. The two records Netlify made for the site are type **NETLIFY** (for `aiwithkalyan.com` and
   `www.aiwithkalyan.com`). Netlify won't let you change them while the domain is attached to the
   site, so first:
   Netlify → your site → **Domain management** → next to aiwithkalyan.com → **Options → Remove
   domain** (do the same for www if it's listed). The DNS zone and any other records (email,
   verification) stay.
3. Back in **Domains → aiwithkalyan.com → DNS settings → Add new record**:
   - Type **A**, Name: leave empty (or `@`), Value: your VPS IP → Save
   - Type **CNAME**, Name: `www`, Value: `aiwithkalyan.com` → Save
   Delete any leftover **NETLIFY** or old **A/AAAA** records for `aiwithkalyan.com` or `www`.
   Leave **MX** and **TXT** records alone (email and verifications).
4. Wait. It usually takes 5–30 minutes (sometimes up to a few hours). Check with
   https://dnschecker.org → `aiwithkalyan.com` → **A**: when most places show your VPS IP, it's done.
5. Open **https://aiwithkalyan.com**. The padlock appears by itself: Caddy (the server's HTTPS
   helper) gets the certificate automatically within a minute of the domain arriving.

**Bought the domain at Hostinger and prefer Hostinger DNS?** That works too: hPanel → Domains →
aiwithkalyan.com → DNS / Nameservers. Use Hostinger's nameservers, then add the same **A** and
**CNAME** records there. Copy any MX/TXT records from Netlify's list first. It takes longer to spread
(up to 24h), so the Netlify DNS route above is quicker.

## Part 5. Check everything works (10 minutes)

| Check | How |
|---|---|
| Website | https://aiwithkalyan.com loads, a video page opens, the PDF shows |
| Sign in | https://aiwithkalyan.com/videos → Google sign-in works (same address, so Google needs no change) |
| Comment bot | Comment a keyword on a video with the bot on → reply within a minute. Server log: `tail -n 20 /var/log/kalyan-os-jobs.log` (no lines = no problems) |
| Instagram | Comment on a Reel. Meta keeps sending webhooks to the same address, now the VPS |
| Hermes | Telegram: `/kalyan-os what needs my attention?` (same address, no change needed) |
| Phone app | Opens as before; remove and re-add it to the home screen only if it misbehaves |

## Part 6. Updates (automatic)

On Netlify the site updated itself when new code arrived on GitHub. The VPS does the same: every 5
minutes it checks GitHub and, if there's new code, rebuilds and restarts (about 3 minutes). The old
version keeps serving until the new build is ready.

- See what happened: `tail -n 30 /var/log/kalyan-os-deploy.log`
- Update right now: `sudo /srv/kalyan-os/deploy/hostinger/deploy.sh`

## Part 7. Switch Netlify off (after a few good days)

1. Netlify → your site → **Site configuration → General → Delete this site**. This also stops its
   scheduled jobs. (Until then both servers check YouTube every minute. That's harmless, since the
   database makes sure each comment is answered once, but it uses double the YouTube quota.)
2. If you kept DNS at Netlify (Part 4), **keep the DNS zone** (Netlify → Domains). Deleting the site
   doesn't remove it, and DNS hosting is free.

## Going back to Netlify (if ever needed)
Re-add the domain to the Netlify site (Domain management → Add domain). Netlify recreates its
records. Delete the A/CNAME records you added in Part 4.

---

## Everyday commands (in the browser terminal, as root)

| What | Command |
|---|---|
| Is the site running? | `systemctl status kalyan-os` (look for **active (running)**) |
| Restart the site | `systemctl restart kalyan-os` |
| Site errors | `journalctl -u kalyan-os -n 50` |
| Scheduled jobs log | `tail -n 30 /var/log/kalyan-os-jobs.log` |
| Update log | `tail -n 30 /var/log/kalyan-os-deploy.log` |
| Change a setting | `nano /srv/kalyan-os/.env`, then `systemctl restart kalyan-os` |
| HTTPS / web server | `systemctl status caddy` · `journalctl -u caddy -n 30` |
| Memory use | `free -h` |

## If something goes wrong

| Problem | Fix |
|---|---|
| Site shows "502 Bad Gateway" | The app isn't running: `systemctl restart kalyan-os`, then check `journalctl -u kalyan-os -n 50` |
| No padlock / certificate error | The domain doesn't point here yet (check dnschecker.org), or ports 80/443 are blocked: hPanel → VPS → **Firewall** → allow TCP 80 and 443 |
| "DATABASE_URL is empty" during setup | `nano /srv/kalyan-os/.env`, fill it in, run `bash setup.sh` again |
| Build fails ("out of memory") | Stop Hermes for a moment (`su - hermes -c "hermes gateway stop"`), run the update again, then start Hermes |
| Sign-in loops back to the login page | `SITE_URL` in `.env` must be exactly `https://aiwithkalyan.com` |
| Comment bot silent | `tail /var/log/kalyan-os-jobs.log`; check the YouTube/Instagram connection on the Comment Bot page |

## What's on the server (for reference)
- Code: `/srv/kalyan-os` (run by the `web` user), settings in `/srv/kalyan-os/.env` (private).
- Service: `kalyan-os` (Next.js on port 3000, only reachable through Caddy).
- HTTPS: Caddy, config `/etc/caddy/Caddyfile`.
- Scheduled jobs: `/etc/cron.d/kalyan-os`: the comment bot every minute, a video/stats sync
  hourly, and an update check every 5 minutes. They replace Netlify's scheduled functions.
- Scripts: `deploy/hostinger/` in the project (`setup.sh`, `deploy.sh`, `auto-update.sh`,
  `jobs.sh`).
