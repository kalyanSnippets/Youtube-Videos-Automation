# Moving aiwithkalyan.com from Netlify to your Hostinger VPS: the complete guide

Follow the phases in order. Each step says **where to click**, **what to type**, **what you should
see**, and **what to do if it looks different**. Lines in grey boxes are things you copy and paste.

**Total time:** about 1½ hours of your time, plus waiting for the domain to switch (usually under
30 minutes).

**Safe to try:** Netlify keeps running the live site until Phase 4. If anything goes wrong before
then, visitors notice nothing. Even after Phase 4 you can switch back in 5 minutes (see Undo at the
end).

```
Before:  visitors ─▶ Netlify ─────────────▶ Supabase database (Singapore)
After:   visitors ─▶ your Hostinger VPS ──▶ Supabase database (Singapore)
                     (website + admin + comment bot + Hermes on one server)
```

What does **not** change: your database and everything in it, your domain name, Google sign-in,
the YouTube and Instagram connections, the Instagram webhook, your phone app and Hermes. They all use
the address `aiwithkalyan.com`, and that stays the same.

---

## Phase 0. Before you start (5 minutes)

Make sure you can log in to each of these, each in its own browser tab:

| Account | Why you need it |
|---|---|
| **app.netlify.com** | To copy your settings and switch the domain |
| **hpanel.hostinger.com** | To open your VPS terminal |
| **supabase.com** | Only if Netlify hides your database address |
| **console.cloud.google.com** | Only if Netlify hides the Google keys (or for the optional YouTube key) |
| **developers.facebook.com** | Only if Netlify hides the Instagram keys |

Also open a **private note** (phone Notes app or a password manager) to paste your settings
into. Never paste them into a chat, an email, or a public document.

Pick a **quiet time** for Phase 4 (the domain switch), when few people visit, e.g. late night. The site
can be unreachable for a few minutes during the switch.

---

## Phase 1. Copy your settings from Netlify (10–15 minutes)

Your site uses about 15 private settings: passwords, keys and IDs. Netlify stores them now; the VPS
needs the same ones.

### 1.1 Open the settings list
1. Go to **app.netlify.com** and click your site (it shows aiwithkalyan.com).
2. Left menu: **Site configuration** → **Environment variables**.
3. You see a list of names (`DATABASE_URL`, `APP_SECRET`, …).

### 1.2 Copy each one
For every variable in the list:
1. Click its name to expand it.
2. Click the **eye** icon (or **Reveal values**) to show the value.
3. Copy it into your private note as one line in the form `NAME=value`, with no spaces around `=`
   and no quotes:
   ```
   DATABASE_URL=postgresql://postgres.abcd:MyPass123@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres
   APP_SECRET=k3J9xQ7v...
   ADMIN_EMAILS=you@gmail.com
   ```

### 1.3 Check you have everything

| Name | Needed? | What it is |
|---|---|---|
| `DATABASE_URL` | **Yes** | Address + password of your Supabase database |
| `APP_SECRET` | **Yes** | Signs your login sessions |
| `ADMIN_EMAILS` | **Yes** | Your Google email (the only one allowed into the admin) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | **Yes** | Google sign-in and the YouTube connection |
| `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` | **Yes** (Instagram) | Your Meta app |
| `INSTAGRAM_WEBHOOK_VERIFY_TOKEN` | **Yes** (Instagram) | The word you made up for the webhook |
| `META_LOGIN_CONFIG_ID` | **Yes** (Instagram) | Your Facebook Login for Business configuration |
| `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | The ones you have | AI replies and Studio |
| `HERMES_MCP_TOKEN` | If you use Hermes | The Hermes password (see 1.5) |
| `YOUTUBE_API_KEY`, `TAVILY_API_KEY`, anything else | If you have it | Optional extras |

You don't need `SITE_URL`, `URL` or anything starting with `NETLIFY`; the VPS sets those itself.

### 1.4 If Netlify won't show a value
Variables marked **secret** can't be revealed. Get them from their source instead:

| Name | Where to find it |
|---|---|
| `DATABASE_URL` | Supabase → your project → **Connect** (top) → **Transaction pooler** → copy the string; replace `[YOUR-PASSWORD]` with your database password (reset it under **Project Settings → Database** if you've lost it, then update it everywhere) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | console.cloud.google.com → **APIs & Services → Credentials** → your OAuth 2.0 Client → copy the ID and secret |
| `INSTAGRAM_APP_ID` / `INSTAGRAM_APP_SECRET` | developers.facebook.com → **My Apps** → your app → **App settings → Basic** → App ID, App secret (click **Show**) |
| `META_LOGIN_CONFIG_ID` | Your Meta app → **Facebook Login for Business → Configurations** → the configuration ID |
| `INSTAGRAM_WEBHOOK_VERIFY_TOKEN` | You made it up. If forgotten, make a new word and put the same word in Meta → your app → **Webhooks** (Instagram) → Edit subscription |
| `APP_SECRET` | Make a new one (see 1.5); the only effect is you sign in again |
| `GEMINI_API_KEY` | aistudio.google.com → **Get API key** |
| `ANTHROPIC_API_KEY` | console.anthropic.com → **API keys** (create a new one) |
| `OPENAI_API_KEY` | platform.openai.com → **API keys** (create a new one) |

### 1.5 Settings you create yourself
`APP_SECRET` and `HERMES_MCP_TOKEN` are passwords you invent. To make a strong one, run this in
the VPS terminal (Phase 2.1 shows how to open it) and copy what it prints:
```bash
openssl rand -hex 32
```
Run it twice if you need both; they must be different.

- If you change `HERMES_MCP_TOKEN`, put the new one in Hermes too (Phase 6).
- Keep using the same value in Netlify while it's still live.

### 1.6 Optional: YouTube API key
Only Studio's research step (searching YouTube for similar videos) uses `YOUTUBE_API_KEY`. The
comment bot doesn't. If you want it:
1. console.cloud.google.com → check the project name at the top is your app's project.
2. **APIs & Services → Library** → search **YouTube Data API v3** → **Enable** (or **Manage** if
   it's already on).
3. **APIs & Services → Credentials → + Create credentials → API key** → copy the `AIza…` key.
4. **Edit API key** → **API restrictions → Restrict key** → tick only **YouTube Data API v3** →
   **Save**.

---

## Phase 2. Install the site on your VPS (20–30 minutes, mostly waiting)

### 2.1 Open the VPS terminal
1. **hpanel.hostinger.com** → **VPS** → your server → **Manage**.
2. On the Overview page, note:
   - **IP address** (e.g. `203.0.113.25`): you need it in Phase 4.
   - **Operating system**: should be **Ubuntu 22.04** or **24.04**.
   - **Location**: if it's in Asia, your admin pages will get faster (your database is in Singapore).
3. Top right: **Browser terminal**. A black window opens with something like `root@srv123456:~#`.
   - If it shows `hermes@…`, type `exit` and press **Enter** to get back to `root`.
4. **Pasting into the terminal:** right-click → **Paste**, or **Ctrl+Shift+V** (Mac: **Cmd+V**).
   Typing passwords shows nothing on screen; that's normal.

### 2.2 Download the setup script
Paste and press **Enter**:
```bash
curl -fsSL https://raw.githubusercontent.com/kalyanSnippets/Youtube-Videos-Automation/claude/sleepy-allen-1gvwaq/deploy/hostinger/setup.sh -o setup.sh
```
Nothing appears. That's correct: it quietly saved a file called `setup.sh`.

### 2.3 Run it
```bash
bash setup.sh
```
It works through 8 steps, each starting with a blue `==> n/8` line:

| Step | What happens | Your part | Time |
|---|---|---|---|
| 1/8 | Updates the server | Wait (lots of text scrolls) | 1–3 min |
| 2/8 | Installs Node.js 22 (runs the website) | Wait | 1 min |
| 3/8 | Installs Caddy (gives the site HTTPS, the padlock) | Wait | 1 min |
| 4/8 | Creates a user called `web` to run the site | Nothing | |
| 5/8 | Downloads your code from GitHub | Nothing. Shows "Downloaded (public repository)" | 30 s |
| **6/8** | **Opens your settings file** | **Fill it in (2.4)** | 5 min |
| 7/8 | Sets up the always-on service, scheduled jobs and HTTPS | Nothing | |
| 8/8 | Builds and starts the website | Wait | 2–5 min |

### 2.4 Fill in your settings (step 6/8)
1. It says `Press Enter to open the editor…` → press **Enter**.
2. A text editor (**nano**) opens:
   ```
   SITE_URL=https://aiwithkalyan.com
   DATABASE_URL=
   APP_SECRET=
   ...
   ```
3. Move with the **arrow keys** (the mouse doesn't work here). Go to the end of each line and paste
   its value from your note:
   - `SITE_URL` is already filled in; leave it exactly as it is.
   - Leave a line empty if you don't have that setting.
   - Lines at the bottom starting with `#` are optional. Only if you have that setting, delete the
     `#` and paste the value after `=`, e.g. `YOUTUBE_API_KEY=AIzaSy…`.
4. **Save:** **Ctrl+O**, then **Enter** (the bottom says `Wrote 30 lines`).
5. **Close:** **Ctrl+X**.

The script continues by itself. If it says **"DATABASE_URL is empty"**, open the file again with
`nano /srv/kalyan-os/.env`, fill it in, save, and run `bash setup.sh` again. It skips what's
already done.

### 2.5 The finish
After the build you'll see:
```
✓ Deployed 2e973c3 …
✓ AI with Kalyan OS is running on this server.

Next (see docs/HOSTINGER.md, Part 4): point your domain to this server.
  In your DNS, set aiwithkalyan.com  →  A record  →  203.0.113.25
```
Check the IP matches the one on your hPanel Overview page.

**If you see red text or `✗`:** scroll up a little, copy the last ~20 lines, and send them to me.
Your live site on Netlify is unaffected.

### 2.6 Quick test before switching (optional, 1 minute)
Still in the terminal:
```bash
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/privacy
```
`200` means the site is running on the VPS. Also check `systemctl status kalyan-os`: it should
say **active (running)** (press **q** to leave that view).

---

## Phase 3. Make sure the VPS can receive visitors (2 minutes)

1. hPanel → VPS → your server → **Security → Firewall** (or **Firewall** in the left menu).
2. If there are **no** firewall rules, nothing is blocked; go on to Phase 4.
3. If there **is** an active firewall, make sure it allows:
   - **TCP 80** (HTTP, needed to get the padlock certificate)
   - **TCP 443** (HTTPS)
   - **TCP 22** (SSH, if you use it)

---

## Phase 4. Point your domain to the VPS (10 minutes + waiting)

Right now aiwithkalyan.com's "address book" (DNS) is managed by Netlify, and it points to Netlify's
servers. You'll change it to point to your VPS.

### 4.1 Take a safety screenshot
1. Netlify → in the **left menu at team level** (click the Netlify logo first if you're inside the
   site) → **Domains**.
2. Click **aiwithkalyan.com**. You see **DNS records**.
3. **Screenshot the whole list.** It's your undo plan.

### 4.2 Detach the domain from the Netlify site
Netlify keeps its own records locked while the domain is attached to the site.
1. Netlify → **your site** → **Domain management** (under Site configuration).
2. Next to **aiwithkalyan.com** → **Options** → **Remove domain** → confirm.
3. If **www.aiwithkalyan.com** is listed separately, remove it the same way.

Your domain and its address book are **not** deleted; email (MX) and verification (TXT) records stay.
From this moment until 4.3 is done, the site can show a Netlify "not found" page, so do 4.3 straight away.

### 4.3 Add the new records
Back to **Domains → aiwithkalyan.com → DNS records**:
1. **Delete** any records of type **NETLIFY**, and any **A** or **AAAA** records whose name is
   `aiwithkalyan.com` or `www.aiwithkalyan.com` (trash icon). **Don't touch MX or TXT records.**
2. **Add new record:**
   - Record type: **A**
   - Name: leave **empty** (if it insists, type `@`)
   - Value: **your VPS IP** (from 2.1/2.5)
   - TTL: leave the default
   - **Save**
3. **Add new record** again:
   - Record type: **CNAME**
   - Name: `www`
   - Value: `aiwithkalyan.com`
   - **Save**

Your list should now show those two new records plus your untouched MX/TXT records.

### 4.4 Wait for the switch to spread
1. Go to **dnschecker.org**, type `aiwithkalyan.com`, choose **A**, and click **Search**.
2. When most rows show **your VPS IP** with green ticks, it has switched. Usually 5–30 minutes,
   occasionally a few hours.

### 4.5 Open the site
1. Open **https://aiwithkalyan.com**, ideally in a **private/incognito window** (browsers
   remember old addresses).
2. You should see your site with a **padlock**. Caddy gets the certificate automatically within a
   minute of the domain reaching your VPS.
3. Certificate warning or old site? Wait 10 minutes and try again in a new private window.

---

## Phase 5. Check everything works (15 minutes)

Tick each one:

| ✓ | Check | How | If it doesn't work |
|---|---|---|---|
| ☐ | **Home page** | Open aiwithkalyan.com, videos and thumbnails show | Terminal: `systemctl status kalyan-os` → should be **active (running)** |
| ☐ | **Video page** | Click a video with a PDF; the document shows with Download | Same as above |
| ☐ | **Sign in** | Open aiwithkalyan.com/videos → **Sign in with Google** → you land on Videos | Check `SITE_URL=https://aiwithkalyan.com` in `/srv/kalyan-os/.env`, then `systemctl restart kalyan-os` |
| ☐ | **YouTube bot** | From another account, comment the keyword on a video whose **Bot is on**. A reply appears within 1–2 min and on the Comment Bot page | `tail -n 20 /var/log/kalyan-os-jobs.log` (empty = fine) |
| ☐ | **Instagram bot** | Comment the keyword on a Reel with the bot on → public reply + DM | Comment Bot page shows the error, if any |
| ☐ | **Hermes** | Telegram: `/kalyan-os what needs my attention?` | Settings page should say **✓ The Hermes connection is on**; see Phase 6 |
| ☐ | **Phone app** | Open it from your home screen | Remove and re-add it from the browser |

If you see an error page mentioning the database: Supabase → **Project Settings → Database →
Network restrictions**. If restrictions are turned on, add your VPS IP.

---

## Phase 6. Hermes (only if you use it)

The address Hermes uses (`https://aiwithkalyan.com/api/mcp`) doesn't change, so **if
`HERMES_MCP_TOKEN` in `/srv/kalyan-os/.env` is the same as in Netlify, there's nothing to do.**

If you made a new token:
1. In the terminal, switch to the Hermes user and open its config:
   ```bash
   su - hermes
   ```
   ```bash
   nano ~/.hermes/config.yaml
   ```
2. Find the `Authorization: "Bearer …"` line under `kalyan:` and replace the token after `Bearer `
   (keep the space and the quotes). Save: **Ctrl+O**, **Enter**, **Ctrl+X**.
3. Test, then restart:
   ```bash
   hermes mcp test kalyan
   ```
   ```bash
   hermes gateway restart
   ```
   `test` should list **23 tools**. 401 = the tokens don't match; 503 = the site doesn't have a token
   (restart it as root: `systemctl restart kalyan-os`).

---

## Phase 7. Switch Netlify off (after 2–3 good days)

Until you do this, both Netlify and the VPS check YouTube every minute. Nobody gets double replies
(the database prevents it), but it uses twice your daily YouTube allowance.

1. Netlify → **your site** → **Site configuration → General** → scroll down to **Danger zone** →
   **Delete this site** → type the name to confirm.
2. **Don't delete anything under Domains.** That's your domain's address book; Netlify keeps
   hosting it for free.

---

## Undo: go back to Netlify (any time before Phase 7)
1. Netlify → your site → **Domain management → Add domain** → `aiwithkalyan.com` (and add
   `www.aiwithkalyan.com` if it asks). Netlify recreates its records.
2. **Domains → aiwithkalyan.com → DNS records**: delete the **A** and **CNAME** records you added
   in 4.3.
3. Within 5–30 minutes visitors are back on Netlify. The VPS can stay as it is.

---

## Living with the VPS

### Updates are automatic
When new code is pushed to GitHub (e.g. after I build something for you), the VPS notices within 5
minutes, rebuilds, and restarts. The old version keeps serving until the new one is ready.

### Everyday commands (Browser terminal, as `root`)
| What | Command |
|---|---|
| Is the site running? | `systemctl status kalyan-os` (press **q** to leave) |
| Restart the site | `systemctl restart kalyan-os` |
| Site error messages | `journalctl -u kalyan-os -n 50` |
| Comment bot / sync jobs log | `tail -n 30 /var/log/kalyan-os-jobs.log` |
| Update history | `tail -n 30 /var/log/kalyan-os-deploy.log` |
| Update right now | `sudo /srv/kalyan-os/deploy/hostinger/deploy.sh` |
| Change a setting | `nano /srv/kalyan-os/.env`, then `systemctl restart kalyan-os` |
| HTTPS / web server status | `systemctl status caddy` |
| Memory in use | `free -h` |

### If something goes wrong
| Problem | Fix |
|---|---|
| **Plain "404 page not found"** | Another web router (Traefik, from a Hostinger Docker template such as Hermes) holds ports 80/443. Run `bash setup.sh` again: it now detects Traefik and adds the site to it instead of Caddy |
| **Site loads but no videos / admin "Something went wrong"** | A broken line in `/srv/kalyan-os/.env`: each setting on its own line, `NAME=value`, no spaces or quotes. Check the start of each line with `cut -c1-22 /srv/kalyan-os/.env`, fix with `nano`, then `systemctl restart kalyan-os` |
| **502 Bad Gateway** | The app stopped: `systemctl restart kalyan-os`, then `journalctl -u kalyan-os -n 50` |
| **No padlock / certificate error** | The domain doesn't point here yet (dnschecker.org), or ports 80/443 are blocked (Phase 3) |
| **Sign-in loops back to the login page** | `SITE_URL` must be exactly `https://aiwithkalyan.com` in `/srv/kalyan-os/.env` |
| **Build fails: "out of memory"** | Pause Hermes during the update: `su - hermes -c "hermes gateway stop"`, run the update, then `su - hermes -c "hermes gateway start"` |
| **Comment bot silent** | `tail /var/log/kalyan-os-jobs.log`; on the Comment Bot page check YouTube/Instagram show as connected |
| **"DATABASE_URL is empty" in setup** | `nano /srv/kalyan-os/.env`, fill it in, then `bash setup.sh` again |
| **Anything else** | Send me the last 20 lines from the terminal or a screenshot |

### What's on the server (for reference)
- Code: `/srv/kalyan-os` (run by the `web` user). Settings: `/srv/kalyan-os/.env` (private, never
  uploaded to GitHub).
- Website service: `kalyan-os` (Next.js on port 3000, reachable only through Caddy).
- HTTPS: Caddy, config in `/etc/caddy/Caddyfile`.
- Scheduled jobs in `/etc/cron.d/kalyan-os`: comment bot every minute, video/stats sync hourly,
  update check every 5 minutes (they replace Netlify's scheduled functions).
- Scripts: `deploy/hostinger/` in the project (`setup.sh`, `deploy.sh`, `auto-update.sh`, `jobs.sh`).
