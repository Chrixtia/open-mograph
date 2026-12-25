# Contributing to Open Mograph

For a fresh agent session, read [AGENTS.md](AGENTS.md) and [ROADMAP.md](ROADMAP.md) before choosing a task.

## One roadmap item at a time

1. Read [ROADMAP.md](ROADMAP.md) and [the capability matrix](skills/open-mograph/references/capability-matrix.md). Select the next small task ID, check dependencies and inspect related implementation/tests. Extend existing functionality instead of duplicating it.
2. Open a focused branch. Describe the designer's problem, scope, supported renderers, unchanged behavior, limitations and acceptance fixture. No creative production gates are required for repository maintenance.
3. Make the smallest coherent change. Prefer typed, versioned contracts and explicit operations; preserve existing projects. Keep licensed inputs, private project files and undo journals out of git.
4. Add regression tests for success and rejection plus visual evidence for appearance changes. Record the level tested (unit, structural file reopen/undo, mocked host, actual Adobe preview/render).
5. Update the matrix, skill/reference guide and examples in the same PR. Change generated adapters through their source in packages/cli/src/adapters.ts and skills/open-mograph; regenerate rather than hand editing them.
6. **Mandatory completion gate: update ROADMAP.md in the same change before finishing every development task.** Mark only verified roadmap tasks complete; link evidence and PR. Run the relevant suite plus full CI. Merge only approved scope. Leave deferred work in ROADMAP.md rather than inflating a PR.

Automated, same-repository Dependabot PRs containing only allowed dependency manifest and GitHub Actions updates are exempt from the manual roadmap entry; the full test and security checks still run. Application changes and all other PRs retain the roadmap requirement. Report vulnerabilities privately using [SECURITY.md](SECURITY.md).

## Keep the repository and installs lean

Every tracked file needs a runtime, documentation, license, build or verification purpose. Name the consumer in the PR. Keep drafts, exports, logs, downloaded media, private inputs, caches and local proofs outside Git. Store short-lived evidence with the CI run. A small fixture belongs with its consuming test and provenance. Keep the native and preset suites in [research/mograph/aep](research/mograph/aep).

All six directories under `skills/` ship directly through Git. Declare core files by purpose in [the skill inventory](packages/skill-files.json). The generated archive adds the CLI and HTML runtime. The MCP package uses its [resource list](packages/mcp/resource-files.mjs). Regenerate the kit, license and adapters with `npm run sync`. Never edit generated copies or check in local archives. Inspect each affected workspace with `npm pack --workspace=packages/cli --dry-run --json` or the equivalent package name after building. A stale output must be investigated before packaging.

## Local verification

From repository root:

    npm ci
    npm run build
    npm run sync
    npm run sync:check
    npm --workspace=showcase run typecheck
    npm test
    python3 -m pip install -r skills/open-mograph/scripts/aep-requirements.txt
    python3 -m unittest discover -s research/mograph/aep -p 'test_aep*.py' -v

Run the pinned corpus commands in the respective AEP/FFX guides when binary compatibility changes. Use actual desktop smoke tests before claiming Adobe visual fidelity or commercial plugin execution. If a renderer/host is unavailable, state that clearly.

## PR checklist

- [ ] Roadmap ID and problem, narrow scope, dependencies
- [ ] Evidence-backed capability change, no unsupported promises
- [ ] Tests and compatibility checks, source/undo preservation for AEP/FFX
- [ ] Original/licensed example and user-facing guide
- [ ] Adapter sync, full suite, relevant host validation or explicit limitation
- [ ] Roadmap and capability matrix updated; follow-up items left open
