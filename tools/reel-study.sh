#!/usr/bin/env bash
# Study a reel before rebuilding its look in Gradient Forms (docs/pattern-ink.md).
#   tools/reel-study.sh <post URL> [output folder]
# Needs yt-dlp and ffmpeg on your PATH. Writes the video and its metadata, sheet.png (a frame a
# second), boil.png (a centre crop at 10 frames a second over 0.8 s), frame.png (one full frame)
# and palette.png (the eight colours used most). Keep downloads for study: don't commit or repost them.
set -euo pipefail
url="${1:?usage: tools/reel-study.sh <post URL> [output folder]}"
out="${2:-./reel-study}"
for t in yt-dlp ffmpeg; do command -v "$t" >/dev/null || { echo "reel-study: $t is not on your PATH" >&2; exit 1; }; done
mkdir -p "$out"
yt-dlp -q --no-progress -o "$out/video.%(ext)s" --write-info-json "$url"
vid=$(ls "$out"/video.* | grep -v '\.json$' | head -n1)
mv -f "$out"/video.info.json "$out/info.json" 2>/dev/null || true
dur=$({ ffmpeg -i "$vid" 2>&1 || true; } | sed -n 's/.*Duration: \([0-9:.]*\).*/\1/p' | awk -F: '{print $1*3600 + $2*60 + $3}')
secs=$(printf '%.0f' "$dur"); rows=$(( (secs + 5) / 6 ))
ffmpeg -loglevel error -y -i "$vid" -vf "fps=1,scale=216:-1,tile=6x${rows}" -frames:v 1 "$out/sheet.png"
mid=$(awk -v d="$dur" 'BEGIN{printf "%.2f", d/2}')
ffmpeg -loglevel error -y -ss "$mid" -i "$vid" -vf "crop=iw/2:iw/2:iw/4:ih/2-iw/4,fps=10,scale=270:-1,tile=4x2" -frames:v 1 "$out/boil.png"
ffmpeg -loglevel error -y -ss "$mid" -i "$vid" -frames:v 1 "$out/frame.png"
ffmpeg -loglevel error -y -i "$vid" -vf "fps=2,palettegen=max_colors=8:reserve_transparent=0,crop=8:1:0:0,scale=256:32:flags=neighbor" "$out/palette.png"
echo "reel-study: $(basename "$vid"), ${secs}s, written to $out"
