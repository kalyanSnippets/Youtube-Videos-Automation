#!/usr/bin/env bash
# One-time setup of AI with Kalyan OS on a Hostinger VPS (Ubuntu 22.04/24.04). Run as root:
#   curl -fsSL https://raw.githubusercontent.com/kalyanSnippets/Youtube-Videos-Automation/claude/sleepy-allen-1gvwaq/deploy/hostinger/setup.sh -o setup.sh && bash setup.sh
# Safe to run again: every step checks whether it's already done.
set -euo pipefail

REPO_HTTPS="https://github.com/kalyanSnippets/Youtube-Videos-Automation.git"
REPO_SSH="git@github.com:kalyanSnippets/Youtube-Videos-Automation.git"
BRANCH="${BRANCH:-claude/sleepy-allen-1gvwaq}"
APP_DIR=/srv/kalyan-os
WEB_HOME=/home/web

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
[ "$(id -u)" -eq 0 ] || { echo "Run this as root (in the Hostinger browser terminal you are root)."; exit 1; }

say "1/8 Updating the server and installing basics"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl git ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https ffmpeg

say "2/8 Installing Node.js 22"
if ! node -v 2>/dev/null | grep -q '^v22\.'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
corepack enable
node -v

say "3/8 Installing Caddy (HTTPS web server)"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
fi

say "4/8 Creating the 'web' user that runs the site"
if ! id web >/dev/null 2>&1; then
  useradd --create-home --home-dir "$WEB_HOME" --shell /bin/bash web
fi
mkdir -p "$APP_DIR" && chown web:web "$APP_DIR"

say "5/8 Downloading your code from GitHub"
if [ ! -d "$APP_DIR/.git" ] && sudo -u web git clone --branch "$BRANCH" "$REPO_HTTPS" "$APP_DIR" 2>/dev/null; then
  echo "Downloaded (public repository)."
elif [ ! -d "$APP_DIR/.git" ]; then
  # Private repository: give the server its own read-only key.
  if [ ! -f "$WEB_HOME/.ssh/id_ed25519" ]; then
    sudo -u web mkdir -p "$WEB_HOME/.ssh"
    sudo -u web ssh-keygen -t ed25519 -N "" -C "kalyan-os-vps" -f "$WEB_HOME/.ssh/id_ed25519" >/dev/null
  fi
  sudo -u web bash -c "ssh-keyscan -t ed25519 github.com >> $WEB_HOME/.ssh/known_hosts 2>/dev/null"
  echo
  echo "Add this key to GitHub so the server can read your code (read-only):"
  echo "  GitHub → your repository → Settings → Deploy keys → Add deploy key"
  echo "  Title: Hostinger VPS   ·   leave 'Allow write access' UNticked"
  echo
  cat "$WEB_HOME/.ssh/id_ed25519.pub"
  echo
  read -r -p "Press Enter after you've added it on GitHub… " _ </dev/tty
  sudo -u web git clone --branch "$BRANCH" "$REPO_SSH" "$APP_DIR"
fi

say "6/8 Your settings (.env)"
if [ ! -f "$APP_DIR/.env" ]; then
  cp "$APP_DIR/deploy/hostinger/env.example" "$APP_DIR/.env"
  chown web:web "$APP_DIR/.env"
  chmod 600 "$APP_DIR/.env"
  echo "Now fill in your settings (copy each value from Netlify). Save with Ctrl+O, Enter, then Ctrl+X."
  read -r -p "Press Enter to open the editor… " _ </dev/tty
  nano "$APP_DIR/.env" </dev/tty
fi
grep -q '^DATABASE_URL=.\+' "$APP_DIR/.env" || { echo "DATABASE_URL is empty in $APP_DIR/.env. Fill it in (nano $APP_DIR/.env) and run setup.sh again."; exit 1; }

say "7/8 Installing the site service, scheduled jobs and HTTPS"
install -m 644 "$APP_DIR/deploy/hostinger/kalyan-os.service" /etc/systemd/system/kalyan-os.service
systemctl daemon-reload
systemctl enable kalyan-os >/dev/null
touch /var/log/kalyan-os-jobs.log && chown web:web /var/log/kalyan-os-jobs.log
cat > /etc/cron.d/kalyan-os <<CRON
# AI with Kalyan OS scheduled jobs (they replace Netlify's scheduled functions)
SHELL=/bin/bash
* * * * * web $APP_DIR/deploy/hostinger/jobs.sh tick >> /var/log/kalyan-os-jobs.log 2>&1
7 * * * * web $APP_DIR/deploy/hostinger/jobs.sh sync >> /var/log/kalyan-os-jobs.log 2>&1
# Auto-update when new code is pushed to GitHub (like Netlify). Delete this line to update by hand only.
*/5 * * * * root $APP_DIR/deploy/hostinger/auto-update.sh >> /var/log/kalyan-os-deploy.log 2>&1
CRON
TRAEFIK_DIR=$(ls -d /docker/traefik* 2>/dev/null | head -1 || true)
if [ -n "$TRAEFIK_DIR" ] && [ -f "$TRAEFIK_DIR/docker-compose.yml" ]; then
  # A Hostinger Docker template (e.g. Hermes) already runs Traefik on ports 80/443: route the site
  # through it instead of Caddy. Traefik also gets the HTTPS certificate.
  echo "Traefik found in $TRAEFIK_DIR: adding aiwithkalyan.com to it (Caddy not used)."
  systemctl disable --now caddy >/dev/null 2>&1 || true
  mkdir -p "$TRAEFIK_DIR/dynamic"
  install -m 644 "$APP_DIR/deploy/hostinger/traefik-aiwithkalyan.yml" "$TRAEFIK_DIR/dynamic/aiwithkalyan.yml"
  if ! grep -q 'providers.file.directory' "$TRAEFIK_DIR/docker-compose.yml"; then
    cp "$TRAEFIK_DIR/docker-compose.yml" "$TRAEFIK_DIR/docker-compose.yml.bak"
    sed -i 's|^\(\s*\)- --providers.docker.exposedbydefault=false|&\n\1- --providers.file.directory=/dynamic\n\1- --providers.file.watch=true|' "$TRAEFIK_DIR/docker-compose.yml"
    sed -i 's|^\(\s*\)- /var/run/docker.sock:/var/run/docker.sock:ro|&\n\1- ./dynamic:/dynamic:ro|' "$TRAEFIK_DIR/docker-compose.yml"
    (cd "$TRAEFIK_DIR" && docker compose up -d)
  fi
else
  install -m 644 "$APP_DIR/deploy/hostinger/Caddyfile" /etc/caddy/Caddyfile
  systemctl enable caddy >/dev/null 2>&1 || true
  systemctl reload caddy || systemctl restart caddy
fi
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
fi

say "8/8 Building and starting the site (takes 2-5 minutes)"
bash "$APP_DIR/deploy/hostinger/deploy.sh"

IP=$(curl -fsS -4 https://ifconfig.me 2>/dev/null || hostname -I | awk '{print $1}')
cat <<DONE

✓ AI with Kalyan OS is running on this server.

Next (see docs/HOSTINGER.md, Part 4): point your domain to this server.
  In your DNS, set aiwithkalyan.com  →  A record  →  $IP
             and www.aiwithkalyan.com → CNAME  →  aiwithkalyan.com
HTTPS turns on by itself a few minutes after the domain points here.

Useful commands:
  Updates: automatic within 5 minutes of new code on GitHub (log: /var/log/kalyan-os-deploy.log)
  Update right now:            sudo $APP_DIR/deploy/hostinger/deploy.sh
  Site status / logs:          systemctl status kalyan-os   ·   journalctl -u kalyan-os -n 50
  Scheduled jobs log:          tail -n 30 /var/log/kalyan-os-jobs.log
DONE
