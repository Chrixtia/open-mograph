# README banner

- README.md supplies the spelling, scaffold command (packages/cli/src/cli.ts defaults to commercial when the template flag is omitted), motion vocabulary and the agent skills badge's orange-red hue. Increase its luminance against the near-black field. Use the existing showcase storyboard's warm neutral contrast.
- showcase/package.json and src/fonts.ts supply the two bundled variable fonts, Remotion and Three.js.
- Original preview and README embed establish 16:9 and 800 CSS pixels. Render at 1280×720. The master is silent.
- Optical lens rack (B0 p=0.09). Map the optical axis to the depth of a Three.js group, apertures to beveled play-shaped dies and their carriers to the partitions of one command field. On release the carriers turn edge-on. Their spacing increases while they remain registered on the rail. When compressed their holes resolve into a single play mark.

## Rebuild from the showcase directory

Frame 324 is the periodic endpoint, excluded from playback. The one-frame timestamp offset in the 60→25 fps conversion keeps the opening image as the first sample. GIF delays are exactly four centiseconds.

```sh
npx remotion render src/index.ts ReadmeBanner out/banner --sequence --image-format=png --gl=swangle
filter="setpts=PTS+1,fps=25:round=near,scale=1280:-2:flags=lanczos"
ffmpeg -y -framerate 60 -i out/banner/element-%03d.png -vf "$filter,palettegen=stats_mode=diff:reserve_transparent=1" -frames:v 1 out/palette.png
ffmpeg -y -framerate 60 -i out/banner/element-%03d.png -i out/palette.png -filter_complex "[0:v]$filter[f];[f][1:v]paletteuse=dither=sierra2_4a:diff_mode=rectangle" -loop 0 ../assets/open-mograph-preview.gif
```
