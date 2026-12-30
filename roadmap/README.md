# After Effects implementation plan

A designer should be able to hand over a project, request an edit, open the delivered copy in the declared AE build and render the intended result. Build toward that outcome one operation at a time. The [product backlog](../ROADMAP.md) tracks shared engine and editor milestones. These briefs break the AE work across those milestones into independently reviewable PRs.

Read the [file support research](file-support.md) for routing decisions, source links and negative cases by format.

## Landing order

| Brief | Depends on | First independently reviewable result |
| --- | --- | --- |
| [AE-00 · Scope and coverage](00-scope.md) | Existing capability matrix | Versioned inventory with an explicit row for every discovered feature and operation |
| [AE-01 · Desktop test bench](01-host.md) | AE-00 | Orbit reopened and rendered on a named AE build |
| [AE-02 · Projects and interchange](02-projects.md) | AE-00; AE-01 for desktop acceptance | One editable project survives a native and a hosted edit |
| [AE-03 · Timeline and animation](03-animation.md) | AE-01, AE-02 | Two instances of one precomp resolve different source times |
| [AE-04 · Typography and compositing](04-compositing.md) | AE-03 | Editable title and matte survive handoff |
| [AE-05 · Effects and host extensions](05-effects.md) | AE-01, AE-02 | One effect and one preset can be independently exercised |
| [AE-06 · Media, rendering and delivery](06-delivery.md) | AE-01, AE-02 | A moved project relinks and renders on a second machine |
| [AE-07 · Release qualification](07-release.md) | All preceding phases | Evidence-backed compatibility statement for a named release |

AE-03, AE-05 and AE-06 can branch independently after AE-02. Start test inventory and fixture design on Linux. Keep actual host acceptance pending until a suitable host runs it. Each numbered work item in a brief is a separate candidate PR. Split again by property family or backend if a single fixture cannot demonstrate the change.

## Instructions for a fresh agent session

Read AGENTS.md, CONTRIBUTING.md, the phase brief and its linked implementation before editing. Pick the first unchecked work item whose prerequisites have evidence on the target branch. In the PR record the task ID, base commit, target host, edited paths, intended observable change and one concrete rejection case. Start with the failing fixture. Keep inputs immutable, use a new output path, and verify the original digest after success, refusal and cancellation.

Record the commit, fixture digest, operation, OS, exact Adobe build, renderer, dependencies, commands, expected and observed values, comparison tolerance and links to sanitized artifacts. State which checks used Python, a simulated host or actual Adobe. For a changed hot path, measure the same fixture on trunk first and declare its time/memory budget before implementation. Require operator review for changed designer interactions. Update the root progress log, the relevant matrix row and the phase item together. Hand off the first pending item, paths to fixtures and any missing host or dependency.

## Meaning of full support

Publish a versioned support profile. Define the denominator before testing: features available in each target AE build, operation per feature, target platforms and supported dependencies. Count required rows missing evidence as open. A host-only operation can qualify when the product drives it and the real host result passes. Opaque preservation proves only preservation. An approximation, baked output, documented refusal or missing plug-in cannot close a required editable or rendering operation. Every exclusion narrows the public claim and requires a recorded rationale. Re-inventory for each Adobe release. An unqualified claim covering every version or arbitrary third-party plug-in has no finite acceptance test.

## Research inputs for implementation

- The community-maintained [AE scripting guide](https://github.com/docsforadobe/after-effects-scripting-guide/tree/77e6bac4cf5ffa4e3b88bb6851a00e1faa5a2240/docs) organizes item, layer, property, text, match-name and render-queue APIs. Use these sections to seed AE-00 and choose property identifiers in AE-03/04. Confirm each identifier and version on the host.
- The [AE plug-in guide](https://github.com/docsforadobe/after-effects-plugin-guide/tree/2f9e318b29cde7079960d54fdb66c3f5472a5773/docs) separates effects, SmartFX, AEGPs, audio and file I/O. Use it to identify extension families missed by a JSX-only inventory. Actual third-party behavior needs the licensed binary and a reproducible fixture.
- Open Mograph already pins [Fortiche's py-aep](https://github.com/forticheprod/py-aep) for binary transactions. Check its supported chunks against the [native workflow](../skills/open-mograph/references/native-aep.md) before extending AE-02. Treat each newly writable chunk as a separate preservation and undo test.
- Use Adobe's [After Effects user guide](https://helpx.adobe.com/after-effects/user-guide.html) to discover features outside the scripting API. Keep a dated source and a build-specific host observation for each inventory entry.

## First run on this checkout

After npm ci and npm run build at the repository root, install the pinned Python backend in an isolated environment. Run the same fixture suites as native CI:

```sh
python3 -m pip install -r skills/open-mograph/scripts/aep-requirements.txt
npm run verify:ae
```

The existing [host smoke test](../skills/open-mograph/references/export-ae.md#desktop-smoke-test) is the live counterpart. For AE-00.1 deliver the inventory first; leave host-evidence fields empty until AE-01 produces artifacts. A useful first row is Orbit / Headline / opacity / edit existing key / JSX / host build / OS. Attach the before and after key values, reopened project digest and frames. A matching pixel result with a flattened headline fails the edit requirement.
