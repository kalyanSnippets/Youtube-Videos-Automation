#!/usr/bin/env bash
# Replaces Netlify's scheduled functions. Called by cron (see setup.sh):
#   jobs.sh tick  -> every minute: comment bot (YouTube poll, Instagram retries, token refresh)
#   jobs.sh sync  -> every hour: new videos, stats, analytics, upload-package matching
set -euo pipefail
set -a; . /srv/kalyan-os/.env; set +a
case "${1:-}" in
  tick) path=/api/comment-bot/run ;;
  sync) path=/api/videos/sync ;;
  *) echo "usage: jobs.sh tick|sync" >&2; exit 2 ;;
esac
curl -fsS --max-time 240 -X POST -H "Authorization: Bearer ${APP_SECRET}" "http://127.0.0.1:3000${path}" -o /dev/null \
  || echo "$(date -Is) ${1} failed" >&2
