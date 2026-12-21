#!/usr/bin/env bash
# Reel 10 render: graphics overlay (3 parallel parts) + native footage plate + audio, then one mux. Usage: render_r10.sh <workdir> <out.mp4> [overlay parts to redo, default "0 1 2"]
set -e; cd "$(dirname "$0")"; W=$1; OUT=$2; mkdir -p "$W"; N=2540; B="--browser-executable=/opt/pw-browsers/chromium --log=error"
npx remotion bundle src/index.ts --out-dir "$W/bundle" >/dev/null 2>&1
ov(){ npx remotion render "$W/bundle" Reel10-PersistentMode "$W/ov$1.mov" --props='{"overlay":true}' --frames=$2-$3 --codec=prores --prores-profile=4444 --pixel-format=yuva444p10le --image-format=png --muted --concurrency=2 $B > "$W/ov$1.log" 2>&1; }
for i in ${3:-0 1 2}; do ov $i $((i*847)) $((i==2 ? 2539 : i*847+846)) & done; wait
npx remotion render "$W/bundle" Reel10-PersistentMode "$W/a.wav" --codec=wav $B > "$W/a.log" 2>&1 &
part(){ python3 r10_plate.py $2 $3 "$W/pl$1.mp4"; ffmpeg -v error -y -i "$W/pl$1.mp4" -i "$W/ov$1.mov" -filter_complex "[1:v]scale=in_color_matrix=bt709:out_color_matrix=bt709[o];[0:v][o]overlay=format=auto,format=yuv420p" -r 30 -c:v libx264 -threads 2 -preset fast -crf 17 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 "$W/v$1.mp4"; }
part 0 0 847 & part 1 847 1694 & wait; part 2 1694 2540
printf "file 'v%s.mp4'\n" 0 1 2 > "$W/l.txt"
# plain gain to -14 LUFS plus a peak limiter, so the voice keeps its natural movement
I=$(ffmpeg -hide_banner -nostats -i "$W/a.wav" -af ebur128 -f null - 2>&1 | awk '/^ +I:/{v=$2}END{print v}'); G=$(python3 -c "print(-14-($I)+0.3)")
ffmpeg -v error -y -f concat -safe 0 -i "$W/l.txt" -i "$W/a.wav" -map 0:v -map 1:a -c:v copy -af "volume=${G}dB,alimiter=limit=0.82:level=false:attack=3:release=60" -c:a aac -b:a 256k -movflags +faststart -shortest "$OUT"
echo DONE
