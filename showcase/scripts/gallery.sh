#!/usr/bin/env bash
# Usage: bash showcase/scripts/gallery.sh [Remotion flags]
set -euo pipefail
cd "$(dirname "$0")/.."
names=(01-pixel-art 02-3d 03-glassmorphism 04-ios)
frames=${GALLERY_FRAMES:-out/gallery}
fps=25
length=$((6 * fps))
mkdir -p "$frames" ../assets/samples
if [[ -z "${GALLERY_FRAMES:-}" ]]; then
  npx remotion render src/gallery/index.tsx Gif "$frames" --sequence --image-format=png --gl=swangle --concurrency=3 "$@"
fi

for i in "${!names[@]}"; do
  start=$(((length + 1) * i))
  # Compare the unencoded endpoint, allowing one level of RGB rounding
  # across parallel Chromium tabs. Never include this frame in playback.
  first=$(printf '%s/element-%03d.png' "$frames" "$start")
  last=$(printf '%s/element-%03d.png' "$frames" "$((start + length))")
  ffmpeg -v error -i "$first" -i "$last" -filter_complex \
    '[0:v]format=gbrp[a];[1:v]format=gbrp[b];[a][b]blend=all_mode=difference' \
    -pix_fmt rgb24 -f rawvideo - | node -e '
      const diff = require("node:fs").readFileSync(0);
      if (!diff.length || diff.some(value => value > 1)) throw Error("Loop mismatch in " + process.argv[1]);
    ' "${names[i]}"

  candidate="$frames/${names[i]}.gif"
  palette="$frames/palette-$i.png"
  input=(-framerate "$fps" -start_number "$start" -i "$frames/element-%03d.png")
  scale=lanczos
  dither=none
  # The blue sculpture changes most pixels on each frame but has a narrow
  # palette. Keep more colours for the gradients and type in the UI examples.
  width=480
  colors=(256 192 128 96 64)
  case "${names[i]}" in
    01-*) scale=neighbor ;;
    02-*) width=360; colors=(24 20 16) ;;
    *) dither=bayer:bayer_scale=4 ;;
  esac
  for count in "${colors[@]}"; do
    filter="trim=end_frame=$length,scale=$width:$width:flags=$scale"
    ffmpeg -v error -y -filter_threads 2 "${input[@]}" -vf "$filter,palettegen=max_colors=$count" -frames:v 1 "$palette"
    ffmpeg -v error -y -filter_complex_threads 2 "${input[@]}" -i "$palette" \
      -filter_complex "[0:v]$filter[shot];[shot][1:v]paletteuse=dither=$dither:diff_mode=rectangle" \
      -frames:v "$length" -loop 0 "$candidate"
    size=$(wc -c < "$candidate")
    echo "$candidate $size bytes ($width px, $count colors)"
    if (( size <= 3500000 )); then break; fi
  done
  if (( size > 3500000 )); then exit 1; fi
done

# Keep the individual GIFs in the render directory. Ship one synchronized strip.
inputs=()
filters=""
for i in "${!names[@]}"; do
  inputs+=(-i "$frames/${names[i]}.gif")
  filters+="[$i:v]scale=300:300:flags=lanczos[t$i];"
done
ffmpeg -v error -y -filter_complex_threads 3 "${inputs[@]}" \
  -filter_complex "${filters}[t0][t1][t2][t3]hstack=inputs=4:shortest=1,format=yuv420p" \
  -frames:v "$length" -c:v libwebp_anim -quality 85 -loop 0 ../assets/samples/four-loops.webp
