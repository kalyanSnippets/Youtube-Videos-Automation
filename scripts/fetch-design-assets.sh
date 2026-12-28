#!/usr/bin/env bash
# The Taste design skill's picture/asset library (~120 MB) isn't kept in git. Run this when a design
# task needs it (its scripts look in .claude/skills/design-taste-frontend/assets). Safe to re-run.
set -euo pipefail
cd "$(dirname "$0")/.."
dest=.claude/skills/design-taste-frontend/assets
[ -d "$dest" ] && { echo "Already there: $dest"; exit 0; }
tmp=$(mktemp -d)
git clone -q --depth 1 https://github.com/Leonxlnx/taste-skill.git "$tmp/taste"
mv "$tmp/taste/skills/taste-skill/assets" "$dest"
rm -rf "$tmp"
echo "Done: $dest"
