#!/usr/bin/env bash
# Update the live site to the latest code: sudo /srv/kalyan-os/deploy/hostinger/deploy.sh
# Pulls the code, installs packages, builds, and restarts. The old version keeps serving until
# the new build succeeds, so a failed build doesn't take the site down.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || exec sudo bash "$0" "$@"
BRANCH="${BRANCH:-claude/sleepy-allen-1gvwaq}"
cd /srv/kalyan-os

# Tell Mission Control how the update went (best effort; the site may be mid-restart).
report() {
  local secret
  secret=$(grep '^APP_SECRET=' /srv/kalyan-os/.env | cut -d= -f2-)
  curl -fsS -m 10 -X POST -H "Authorization: Bearer ${secret}" -H "content-type: application/json" \
    -d "{\"source\":\"deploy\",\"ok\":$1,\"summary\":$(printf '%s' "$2" | python3 -c 'import json,sys;print(json.dumps(sys.stdin.read()))')}" \
    http://127.0.0.1:3000/api/events -o /dev/null 2>/dev/null || true
}
trap 'report false "Site update failed during: ${BASH_COMMAND:0:120}. The previous version is still running."' ERR
sudo -u web git fetch origin "$BRANCH"
sudo -u web git checkout -q "$BRANCH"
sudo -u web git reset -q --hard "origin/$BRANCH"
# Build into apps/web/.next-new while the live site keeps serving apps/web/.next, so visitors never
# hit half-replaced files. Then swap the folders and restart (a few seconds).
sudo -u web bash -lc 'cd /srv/kalyan-os && corepack pnpm install --frozen-lockfile && set -a && . ./.env && set +a && rm -rf apps/web/.next-new && NEXT_BUILD_DIR=.next-new corepack pnpm --filter @yaos/web build'
# The browser that turns resource guides into PDFs (once; best effort, the page still works without it).
if ! ls /home/web/.cache/ms-playwright/chromium_headless_shell-* >/dev/null 2>&1; then
  (cd /srv/kalyan-os/apps/web && npx --yes playwright-core install-deps chromium >/dev/null 2>&1 || true)
  sudo -u web bash -lc 'cd /srv/kalyan-os/apps/web && npx --yes playwright-core install --only-shell chromium' || echo "PDF browser not installed yet (guides fall back to print view)"
fi
cd /srv/kalyan-os/apps/web
rm -rf .next-old
[ -d .next ] && mv .next .next-old
mv .next-new .next
cd /srv/kalyan-os
systemctl restart kalyan-os
sleep 4
if curl -fsS -o /dev/null http://127.0.0.1:3000/privacy; then
  echo "✓ Deployed $(sudo -u web git log -1 --format='%h %s')"
  trap - ERR
  sleep 2
  report true "Site updated: $(sudo -u web git log -1 --format='%s' | cut -c1-120)"
else
  echo "✗ The site didn't come back. See: journalctl -u kalyan-os -n 50" >&2
  exit 1
fi
