#!/usr/bin/env bash
# Renders the effects-skill clips for Reel 10 (only the seconds that use them), two at a time.
set -e; cd "$(dirname "$0")"; W=$(mktemp -d); SK=../.claude/skills/effects
one(){ read -r A N <<<"$(python3 -c "import json;p=json.load(open('fx_plans_r10.json'))['$1'];json.dump({'effects':p['effects']},open('$W/$1.json','w'));a=round(p['a']*30);print(a/30,round(p['b']*30)-a)")"
 ffmpeg -v error -y -ss "$A" -i public/r/r10f_aroll.mp4 -frames:v "$N" -c:v libx264 -crf 14 -preset veryfast -c:a aac "$W/$1.mp4"
 $SK/.venv/bin/python $SK/scripts/fx.py --plan "$W/$1.json" "$W/$1.mp4" "public/r/r10fx_$1.mp4" > "$W/$1.log" 2>&1 || tail -5 "$W/$1.log"; }
export -f one; export W SK
printf '%s\n' ${@:-hidden handsoff comment follow} | xargs -P2 -I{} bash -c 'one {}'
