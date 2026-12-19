# Style Blueprint 11 — Seamless loops

Use for repeating geometry, ambient GIFs or a cyclic product demonstration. Pick one period and decide which elements must return to their starting positions. Identical elements may exchange places if their lighting, depth and velocities also match.

**Study** — [Dan Stein’s Geometry Loop #9](https://www.youtube.com/watch?v=JDfHPgSzSfI) cycles through a row, winding path, stepped mass, nested shapes and tunnel before the row returns. The repeated arrangement hides the join. Borrow the principle by designing the return move first.

## Author one period

For a five-second cycle at 60 fps, render frames 0 through 299. Frame 300 is the virtual start of the next pass. For a travelling wave of dots, sample each dot from the same clock.

```ts
const period = 300;
const phase = 2 * Math.PI * (frame / period - index / count);
const x = originX + index * spacing;
const y = baseline + amplitude * Math.sin(phase);
```

For a staged loop, bend the row into an arc, close the arc into a ring, then unfold the far side into the original row. Match the incoming and outgoing tangents. Use integer cycles for secondary rotation and wrap noise, camera and masks on the same period.

**Review** — Compare 0 with the virtual endpoint for equality. Compare the displacements 298→299, 299→0 and 0→1 for a speed spike or pause. Play the exported file three times. For GIF, check the encoded frame delays and palette flicker. A 25 fps export allows exact 40 ms delays.
