#!/usr/bin/env bash
# ONE SHAPE. EVERY STUDIO. — flagship production pipeline.
# Run from anywhere; paths resolve to the showcase workspace.
# Requires: npm run build at the repo root, ffmpeg, python3.
# Optional: REMOTION_BROWSER_EXECUTABLE=/usr/bin/chromium
set -euo pipefail

SHOWCASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ROOT="$(cd "$SHOWCASE/.." && pwd)"
CLI="node $ROOT/packages/cli/dist/cli.js"
COMP="OneShapeEveryStudio"
ENTRY="src/index.ts"
OUT="$SHOWCASE/out"
STILLS="$OUT/flagship-stills"
BROWSER_FLAG=()
if [[ -n "${REMOTION_BROWSER_EXECUTABLE:-}" ]]; then
  BROWSER_FLAG=(--browser-executable="$REMOTION_BROWSER_EXECUTABLE")
fi
cd "$SHOWCASE"
mkdir -p "$OUT" "$STILLS"

stills() {
  # Gate 1: key stills at final framing, one per act plus the resolve.
  for frame in 72 186 300 468 588 726 828; do
    npx remotion still "$ENTRY" "$COMP" "$STILLS/frame-$frame.png" \
      --frame="$frame" --gl=swangle "${BROWSER_FLAG[@]}"
  done
  echo "Gate 1 stills in $STILLS"
}

audio() {
  # Original score + anchored SFX, mixed music-as-master, loudnorm mastered.
  python3 scripts/gen_flagship_music.py "$OUT/flagship-music.wav"
  $CLI sfx src/flagship/sfx-cues.json "$OUT/flagship-sfx.wav" \
    --fps 60 --duration 14 \
    --mix-music "$OUT/flagship-music.wav" --out-mixed "$OUT/flagship-mix.m4a"
  ffmpeg -y -v error -i "$OUT/flagship-mix.m4a" \
    -af "loudnorm=I=-14:TP=-2.5:LRA=11,aresample=48000,asetpts=N/SR/TB,apad" -t 14 \
    -c:a pcm_s16le "$OUT/flagship-master.wav"
  echo "Mastered audio: $OUT/flagship-master.wav (-14 LUFS target, TP <= -1)"
}

mux() {
  # mux <silent.mp4> <out.mp4>
  ffmpeg -y -v error -i "$1" -i "$OUT/flagship-master.wav" \
    -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest "$2"
  echo "Muxed $2"
}

draft() {
  # Gate 2: half-scale, full-fps draft with mastered sound for full watch.
  npx remotion render "$ENTRY" "$COMP" "$OUT/flagship-draft-silent.mp4" \
    --scale=0.5 --gl=swangle --concurrency=2 --codec=h264 "${BROWSER_FLAG[@]}"
  audio
  mux "$OUT/flagship-draft-silent.mp4" "$OUT/flagship-draft.mp4"
}

final() {
  # Final rendered once at locked 1920x1080/60, then mastered mux + QA.
  npx remotion render "$ENTRY" "$COMP" "$OUT/one-shape-every-studio-silent.mp4" \
    --gl=swangle --concurrency=2 --codec=h264 "${BROWSER_FLAG[@]}"
  audio
  mux "$OUT/one-shape-every-studio-silent.mp4" "$OUT/one-shape-every-studio.mp4"
  qa
}

qa() {
  $CLI validate-storyboard src/flagship/storyboard.json
  $CLI benchmark "$OUT/one-shape-every-studio.mp4" \
    --storyboard src/flagship/storyboard.json --strict
  $CLI sheet "$OUT/one-shape-every-studio.mp4" "$STILLS/contact-sheet.png" --fps 2
  $CLI gif "$OUT/one-shape-every-studio.mp4" "$OUT/one-shape-every-studio.gif" \
    --width 800 --fps 20 --max-mb 8
}

case "${1:-}" in
  stills) stills ;;
  audio) audio ;;
  draft) draft ;;
  final) final ;;
  qa) qa ;;
  *)
    echo "Usage: bash showcase/scripts/flagship.sh stills|audio|draft|final|qa" >&2
    exit 2
    ;;
esac
