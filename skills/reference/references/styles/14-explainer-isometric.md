# Style Blueprint 14 — Isometric explainers

Use when the viewer needs to understand a route or dependency. For quantitative comparisons use 05. For a product workflow inside a screen use 06.

**Study** — [KrishaStudio’s SafeLiShare explainer](https://www.youtube.com/watch?v=Q5AF9ZhvQpI) keeps a funnel, pipes and destinations in view as risk labels and controls appear. The same structure explains both the problem and its resolution.

## Follow one item

1. Draw a small network in world coordinates. For a parcel sorter, place intake, scanner and two exits on one grid. Use a consistent orthographic view. A true isometric projection with vertical height z is `screenX = (x-y) * cos(π/6)`, `screenY = (x+y) * 0.5 - z` before scale and translation.
2. Establish the route in a wide view. Follow one marked parcel to the scanner. Sample position by distance along the path so short segments take less time.
3. Show the failure at its cause. Stop the parcel at an unreadable label. Attach a short callout to the scanner and keep its text upright in screen space.
4. Correct the label, open the appropriate gate and follow the same parcel to its destination. Pull back to reveal the whole route with the delivered item visible.

**Review** — At each crossing, verify which object occludes the other. Offset a label or change the route if the parcel vanishes at a decision point. With narration muted, ask where the item entered, what changed and which exit it took.
