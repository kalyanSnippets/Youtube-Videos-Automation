#!/usr/bin/env bash
# Like Netlify's auto-deploy: every 5 minutes (cron, see setup.sh) check GitHub for new code on the
# site's branch and, if there is any, run deploy.sh. Turn off: delete the auto-update line in /etc/cron.d/kalyan-os.
set -euo pipefail
BRANCH="${BRANCH:-claude/sleepy-allen-1gvwaq}"
cd /srv/kalyan-os
exec 9>/tmp/kalyan-os-deploy.lock
flock -n 9 || exit 0 # a deploy is already running
sudo -u web git fetch -q origin "$BRANCH"
if [ "$(sudo -u web git rev-parse HEAD)" != "$(sudo -u web git rev-parse "origin/$BRANCH")" ]; then
  echo "$(date -Is) new code found, deploying"
  bash /srv/kalyan-os/deploy/hostinger/deploy.sh
fi
