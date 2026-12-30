# Passing work between Open Mograph skills

Install all folders side by side. Start with [brief](../../brief/SKILL.md) for new work, [inspect](../../inspect/SKILL.md) for existing AE files, or the narrowest matching skill when its inputs already exist. Use the same project folder throughout. Open the next linked SKILL.md and continue in the same conversation when authorized. A handoff does not require another agent.

Before switching, record the following in the conversation or the project's existing job notes. Use paths relative to the project. Preserve exact user constraints and provide the smallest useful set of files.

- **Next** — one linked skill and the specific job to do.
- **Inputs** — revision, artifact paths, approved decisions, expected result and any rejected alternatives.
- **Checks** — what ran, the observed result and evidence paths. Name any pending approval or unavailable check.

Read those files before acting. If an input changed, return to the skill responsible for it and invalidate affected approvals. Stop at a missing required approval, a conflicting lock or the requested deliverable. For feedback, send the failing frame or property and expected value back to its owner. Never start a new production just to inspect or repair a file.

Example handoff from stills to animate

> Next, animate the approved reveal in revision 3 using storyboard.json and stills/022.png. Keep 90 frames at 30 fps and silence. The user approved stills 0, 22, 44 and 89 for revision 3. Check that the title lands on frame 44. Send the result to draft.

## Tools

Use Node.js 22 or later. In the release ZIP the CLI is `reference/scripts/open-mograph.mjs`. Invoke it with Node from the project directory using the absolute path to that script, followed by the documented subcommand. In a source checkout run `npm ci` and `npm run build`, then use `packages/cli/dist/cli.js`. Shared helpers and manuals live in the reference folder. The CLI can initialize a new project with `init my-video --template blank`. Keep existing projects intact.
