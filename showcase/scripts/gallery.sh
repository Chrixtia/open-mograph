#!/usr/bin/env bash
# Usage: bash showcase/scripts/gallery.sh [Remotion flags]
set -euo pipefail
cd "$(dirname "$0")/.."
names=(01-tactile-ui-morph 02-3d-product-bridge 03-kinetic-swiss-mask 04-interactive-dataviz-ad)
frames=${GALLERY_FRAMES:-out/gallery}
mkdir -p out/gallery
if [[ -z "${GALLERY_FRAMES:-}" ]]; then
  npx remotion render src/gallery/index.tsx Gallery "$frames" --sequence --image-format=png --gl=swangle --concurrency=3 "$@"
  # Compare all endpoint pairs in the same browser. Independent GPU tabs can
  # round antialiased edges differently even for the same animation time.
  npx remotion render src/gallery/index.tsx Gallery "$frames/endpoints" --sequence \
    --frames=0,96,97,193,194,290,291,387 --image-format=png --concurrency=1 "$@"
  for first in 0 97 194 291; do
    cmp "$(printf '%s/endpoints/element-%03d.png' "$frames" "$first")" \
        "$(printf '%s/endpoints/element-%03d.png' "$frames" "$((first+96))")"
  done
fi
work=$(mktemp -d out/gallery/.encode.XXXXXX)
trap 'rm -f "$work/candidate.gif" "$work/palette.png" && rmdir "$work"' EXIT
candidate="$work/candidate.gif"
palette="$work/palette.png"
for i in "${!names[@]}"; do
  start=$((97*i))
  gif="out/gallery/${names[i]}.gif"
  input=(-framerate 24 -start_number "$start" -i "$frames/element-%03d.png")
  for colors in 256 192 128 96 64 48 32; do
    ffmpeg -v error -y -filter_threads 2 "${input[@]}" -vf "trim=end_frame=96,palettegen=stats_mode=diff:max_colors=$colors" -frames:v 1 "$palette"
    ffmpeg -v error -y -filter_complex_threads 2 "${input[@]}" -i "$palette" \
      -filter_complex "[0:v]trim=end_frame=96[shot];[shot][1:v]paletteuse=dither=sierra2_4a:diff_mode=rectangle" \
      -frames:v 96 -loop 0 "$candidate"
    size=$(wc -c < "$candidate")
    echo "$gif $size bytes ($colors colors)"
    if (( size <= 3500000 )); then break; fi
  done
  if (( size > 3500000 )); then exit 1; fi
  mv "$candidate" "$gif"
done
