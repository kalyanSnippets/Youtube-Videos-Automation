# Hermes + AI with Kalyan OS: beginner setup guide

**What you'll have at the end:** you message your own Telegram bot, and Hermes (running on your
Hostinger VPS) reads and changes AI with Kalyan OS for you: ideas and scripts before a video,
prompts/resources and the comment bot after it, comment and analytics reports every day.

```
You (Telegram) ──▶ Hermes on your Hostinger VPS ──▶ AI with Kalyan OS (aiwithkalyan.com/api/mcp)
                         │ memory, skills,                  videos · prompts/resources · comment bot
                         │ scheduled jobs                   analytics · upload packages · Studio
```

Time needed: about 1 hour the first time. Copy each command exactly. Lines starting with `#` are
notes; you don't type them.

---

> Moving the site to this same VPS? Follow docs/HOSTINGER.md. Then in Part 1 put
> `HERMES_MCP_TOKEN` in `/srv/kalyan-os/.env` (and `systemctl restart kalyan-os`) instead of Netlify.

## Part 1. Turn on the Hermes connection in your app (5 minutes)

The app only talks to Hermes when it has a secret key. You make the key, then put the same key in
two places: Netlify (the app) and Hermes.

1. Make a long random key. Easiest: on the VPS (Part 2, step 2) run `openssl rand -hex 32`. Or use
   any password generator set to 64 characters, letters and numbers only.
2. **Keep this key private.** Anyone with it can change your videos and post replies.
3. Netlify → your site → **Site configuration → Environment variables → Add a variable**:
   - Key: `HERMES_MCP_TOKEN`
   - Value: the key from step 1
   - Save.
4. Netlify → **Deploys → Trigger deploy → Deploy site**. Wait until it says Published.
5. Check: open your admin → **Settings**. The "Hermes (your AI agent)" box should say
   **✓ The Hermes connection is on.**

---

## Part 2. Prepare your Hostinger VPS (15 minutes)

### 2.1 Open a terminal on the VPS
Hostinger hPanel → **VPS** → your server → **Browser terminal** (top right). A black window opens;
you're logged in as `root`. (Or from your computer: `ssh root@YOUR_VPS_IP` with the root password
from the VPS **Overview** page.)

Check the system is Ubuntu: `lsb_release -a` (Ubuntu 22.04 or 24.04 is ideal). If you chose a
different OS template, Hostinger lets you switch under **OS & Panel → Operating System**.

### 2.2 Update the server
```bash
apt update && apt -y upgrade
apt install -y git curl
```

### 2.3 Make a normal user for Hermes
Hermes's docs say never to run it as `root`. Create a user called `hermes`:
```bash
adduser hermes
```
Type a password twice (nothing shows while typing, that's normal), then press Enter for the
questions. Then:
```bash
usermod -aG sudo hermes
loginctl enable-linger hermes
su - hermes
```
The prompt now starts with `hermes@`. **Do every remaining step as this user.** (Next time you
open the browser terminal, run `su - hermes` first.)

---

## Part 3. Install Hermes (10 minutes)

```bash
curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash
source ~/.bashrc
hermes doctor
```
The installer sets up everything Hermes needs (Python, Node.js, a browser for web tools).
`hermes doctor` should finish without red errors. If it suggests a fix, run what it says.

### 3.1 Choose the AI model
```bash
hermes setup
```
The wizard asks which provider to use. Good choices:
- **OpenRouter** (one key, every model). Get a key at openrouter.ai → Keys. Then pick a Claude
  Sonnet model.
- **Anthropic** (Claude) with an API key from console.anthropic.com.

Hermes needs a model with at least 64K context; Claude, GPT and Gemini models all qualify. You can
change it later with `hermes model`.

Try it once in the terminal: `hermes`, type `hello`, and press Ctrl+C twice to leave.

---

## Part 4. Connect Telegram (10 minutes)

1. In Telegram, open **@BotFather** → send `/newbot` → give it a name (e.g. *Kalyan OS*) and a
   username ending in `bot` (e.g. `kalyan_os_bot`). BotFather replies with a **token** like
   `123456789:ABC...`. Keep it secret.
2. Find your own Telegram user number: message **@userinfobot**; it replies with your **Id**
   (a number like `987654321`).
3. On the VPS:
   ```bash
   hermes gateway setup
   ```
   Choose **Telegram**, paste the bot token, and enter your Id as the allowed user. Only you can
   use the bot; strangers are refused.
4. Lock the secrets file:
   ```bash
   chmod 600 ~/.hermes/.env
   ```
5. Make Hermes run 24/7, restart on reboot, and start it:
   ```bash
   export XDG_RUNTIME_DIR=/run/user/$(id -u)
   hermes gateway install
   hermes gateway start
   hermes gateway status
   ```
   `status` should say it's running.
6. In Telegram, open your new bot, press **Start**, and send `hello`. Hermes answers.
7. Send `/sethome`. Your scheduled reports will arrive in this chat.

---

## Part 5. Connect Hermes to AI with Kalyan OS (5 minutes)

1. Open the Hermes settings file:
   ```bash
   nano ~/.hermes/config.yaml
   ```
2. Use the arrow keys to go to the very end of the file and paste this (Ctrl+Shift+V in the browser
   terminal). Replace `PASTE_YOUR_KEY_HERE` with the key from Part 1:
   ```yaml
   mcp_servers:
     kalyan:
       url: "https://aiwithkalyan.com/api/mcp"
       headers:
         Authorization: "Bearer PASTE_YOUR_KEY_HERE"
   ```
   The spaces at the start of each line matter (2, 4, 6, 8). If the file already has an
   `mcp_servers:` line, add only the `kalyan:` block under it.
3. Save and exit: **Ctrl+O**, **Enter**, **Ctrl+X**.
4. Test the connection:
   ```bash
   hermes mcp test kalyan
   ```
   It should list 23 tools (overview, list_videos, update_video, …). If it says 401, the key in
   config.yaml doesn't match Netlify's `HERMES_MCP_TOKEN`. If it says 503, Part 1 isn't deployed yet.
5. In Telegram send `/reload mcp` (answer yes). The gateway also picks it up by itself within a
   minute.

## Part 6. Install the AI with Kalyan OS skill (2 minutes)

This skill teaches Hermes your workflow and the safety rules (it always asks before changing
anything or posting publicly).
```bash
hermes skills install https://aiwithkalyan.com/hermes/SKILL.md --name kalyan-os
```
Then in Telegram: `/kalyan-os what needs my attention today?`

Hermes should answer with failed comments, videos missing a prompt/resource, packages waiting, and
your subscriber numbers. 🎉 **You're connected.**

### Optional: bring your Claude skills too
Your Claude skills (scriptwriter, idea lab, viewer value, editor…) use the same SKILL.md format.
Get each skill's SKILL.md file (from where you made it, or download it from claude.ai if your plan
offers that), then in the VPS terminal create its folder and paste the SKILL.md content:
```bash
mkdir -p ~/.hermes/skills/creator/ai-with-kalyan-scriptwriter
nano ~/.hermes/skills/creator/ai-with-kalyan-scriptwriter/SKILL.md
```
Paste, save (Ctrl+O, Enter, Ctrl+X). Each skill becomes a Telegram command, e.g.
`/ai-with-kalyan-scriptwriter`. (Skills with extra files need those files copied into the same
folder.)

---

## Part 7. Your YouTube workflow on Telegram

Just talk normally. Hermes reads first, and asks "OK to do this?" before every change. Reply
**yes**/**no**.

### Before the video
| Step | You send | Hermes does |
|---|---|---|
| 1. Idea | "New video idea: Immich, self-hosted Google Photos. It's a Short." | Starts a Studio project, researches ideas, sends you the top 3 with scores |
| 2. Pick | "Go with idea 2" | Selects it, runs competitor research and the fact check, reports |
| 3. Script | "Write the script" | Runs the script step, sends the hook + outline + link |
| 4. Approve | "Approve the script" | Approves it, makes the production plan and shot list |
| 5. Package | Paste Claude's upload package | Imports it; each video's keyword + prompt is set up the moment it goes live |

### After the video
| Step | You send | Hermes does |
|---|---|---|
| 6. Posted | "Just posted the Immich Short" | Checks for the new video, then sets the keyword, the resource and the bot ON (asks first) |
| 7. Resource | "Use this guide: https://drive.google.com/file/d/…" | Attaches the PDF; your site shows it formatted with Download |
| 8. Comments | "Any comments I need to answer?" | Lists failed/skipped ones, drafts replies, posts after your yes |
| 9. Results | "How did it do?" | Views, watch %, subscribers gained, best/weakest video, one lesson |
| 10. Viewer FAQ | "Remember: my mic is a Shure MV7" | Adds it to the comment bot's About notes so the bot can answer |

Tip: for Google Drive files, set sharing to **Anyone with the link → Viewer** first.

### Set up your automatic routines (send these once)
- "Every morning at 8am, run the kalyan-os overview and send me a short brief: what needs my
  attention, yesterday's numbers, and comments to answer."
- "Every evening at 9pm, check for new videos with no prompt/resource or with the bot off, and
  ask me what to do."
- "Every Monday at 9am, send me a weekly YouTube report with my best and weakest video, the
  subscriber trend, and 3 video ideas for next week based on what worked."

See or remove them: `/cron list`, `/cron remove <id>`. On the VPS: `hermes cron list`.

Scheduled jobs only **read and report**. They can't change anything without you, because Hermes
denies approvals in cron by default. Keep it that way.

---

## Part 8. Keep it safe
- Only your Telegram Id is allowed (Part 4). Never set `GATEWAY_ALLOW_ALL_USERS=true`.
- Secrets live in `~/.hermes/.env` (locked with `chmod 600`) and the app key in `config.yaml`.
  Never paste them into a chat.
- Leaked key? Make a new one, update Netlify (`HERMES_MCP_TOKEN`) **and** config.yaml, redeploy,
  then `hermes gateway restart`. The old key stops working immediately.
- Keep Hermes up to date: `hermes update` once a week.
- Hostinger hPanel → VPS → **Firewall**: you don't need to open any ports for Hermes. Telegram
  and the app connection both go *out* from the VPS.

## Part 9. If something goes wrong

| Problem | Fix |
|---|---|
| Bot doesn't answer on Telegram | `hermes gateway status`; if stopped: `hermes gateway start`. Logs: `tail -50 ~/.hermes/logs/gateway.log` |
| `Failed to connect to bus` when installing the gateway | Run `export XDG_RUNTIME_DIR=/run/user/$(id -u)` and try again. Still failing? Log in directly as the user (`ssh hermes@YOUR_VPS_IP`) instead of `su - hermes` |
| `hermes: command not found` | You're not the `hermes` user or the shell wasn't reloaded: `su - hermes`, then `source ~/.bashrc` |
| "Wrong or missing key" / 401 | The key in config.yaml ≠ Netlify's `HERMES_MCP_TOKEN`. Copy it again, no spaces |
| "The Hermes connection is off" / 503 | Add `HERMES_MCP_TOKEN` in Netlify and redeploy |
| Hermes doesn't seem to know the tools | Send `/reload mcp`, or `hermes gateway restart` |
| A Google Drive link fails | Share → Anyone with the link → Viewer. Files must be PDF/Word/.md/.txt under 5 MB |
| Sync times out | The hourly check still runs on its own; ask again in a few minutes |
| Something odd after a Hermes update | `hermes doctor`, then `hermes config check` and `hermes config migrate` |

---

## Hermes installed from Hostinger's Docker template (hPanel → OS & Panel → Hermes Agent)

If `docker ps` shows a container like `hermes-agent-…-hermes-agent-1`, Hermes runs in Docker and
Parts 2–4 above are already done for you. Its settings live in **`/opt/data/config.yaml`** inside the
container (not `~/.hermes`). From the VPS terminal as root:

```bash
C=$(docker ps --format '{{.Names}}' | grep hermes-agent | head -1); echo "$C"
docker exec "$C" grep -n "mcp_servers" /opt/data/config.yaml || echo "no mcp_servers yet"
```
- **No `mcp_servers` yet:** add the block from Part 5 to `/opt/data/config.yaml` (the key can be
  read from `/srv/kalyan-os/.env` when the site runs on the same VPS).
- **It already has one (e.g. ClawLink):** add `kalyan:` *under the existing* `mcp_servers:`, never a
  second `mcp_servers:` line. Hermes ignores the whole file if a key appears twice.

Then:
```bash
docker exec "$C" hermes config check
docker exec "$C" hermes mcp test kalyan          # 23 tools
docker exec -it "$C" hermes skills install https://aiwithkalyan.com/hermes/SKILL.md --name kalyan-os
docker restart "$C"
```
Commands from this guide work the same way with `docker exec "$C"` in front, e.g.
`docker exec "$C" hermes cron list`.

---

### Reference: what Hermes can do in the app (23 tools)
**Read:** overview, list_videos, get_video, analytics, list_comments, list_upload_packages,
list_projects, get_project, get_brand_notes.

**Write (asks you first):** update_video (keyword, prompt/resource text, name, prompt-or-resource,
extra link, bot on/off, hide), attach_file_from_url, attach_file, remove_file,
import_upload_package, link_package_to_video, reply_to_comment, retry_comment, sync_videos_now,
start_new_video, select_idea, run_studio_step, approve_script, update_brand_notes.

The connection address is `https://aiwithkalyan.com/api/mcp` and needs the `Authorization: Bearer`
key. The skill is served at `https://aiwithkalyan.com/hermes/SKILL.md` (no secrets in it).
