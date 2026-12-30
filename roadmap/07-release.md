# AE-07 · Release qualification

Parent work: FND-07, SKILL-13. See the [landing order and evidence contract](README.md).

## Starting point

A broad feature list can hide an untested operation on one platform. Release qualification joins the frozen inventory to the evidence by feature, operation, host build, OS and dependencies. Start at [skills/open-mograph/references/capability-matrix.md](../skills/open-mograph/references/capability-matrix.md).

The [strict coverage audit](00-scope.md#run-the-coverage-audit) verifies local artifact bytes when metadata is complete. Each artifact still needs the matching domain check, such as the [Orbit verifier](01-host.md#orbit-bench), plus confirmation of which desktop produced it. A digest alone cannot identify the machine or establish the result.

## Work items in order

- [ ] **AE-07.1** Generate a release table from AE-00. Require a matching result with artifact digests and the tested revision for each required row. Report missing, failed, blocked, approximated and excluded rows separately. Invalidate affected evidence on code, host, fixture or dependency change.
- [ ] **AE-07.2** Run a clean-machine recipient exercise: collect, move, reopen, edit, undo, save again and render. Repeat per supported platform/build. Review named exceptions, install prerequisites and known losses. Publish a scoped support statement and the evidence bundle.

## Acceptance and handoff

Remove one host result and inject one stale passing result from a different build. Both must block the claim. Publish full support for the named profile only when every required operation passes and a reviewer reproduces the handoff.

Have the recipient start from the release artifact on a machine outside the author's checkout. Record which operations they can repeat without the project author. For every required row, resolve the evidence link and verify the artifact digest. A failed host is an explicit release blocker for that profile. Publish narrower working profiles by name and retain failed combinations so subsequent releases can reproduce them.
