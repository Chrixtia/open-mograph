# AE-01 · Desktop test bench

Parent work: FND-06, FND-07. See the [landing order and evidence contract](README.md).

## Starting point

Orbit is a three-second title. Its JSX exporter and Python writer use different creation paths. A parser reopening the output and a mock executing JSX cannot test Adobe font resolution or rasterization. Start at [skills/open-mograph/references/export-ae.md](../skills/open-mograph/references/export-ae.md).

## Work items in order

- [ ] **AE-01.1** On one licensed host, build Orbit through each route, inspect composition and stack order, change Headline and move its opacity key, save to a fresh file, close and reopen. Read the changed values through AE.
- [ ] **AE-01.2** Repeat on the second OS for every target build. Use Render Queue or aerender to render the same frames before and after the edit. Archive input manifests, lossless frames, comparisons and host logs. Exercise missing font, cancelled Save As and unavailable host.

## Acceptance and handoff

Agree expected changed frames and an invariant region before running. Both variants must reopen editable; the changed frames must reflect the edit and the invariant region must stay within the recorded tolerance. Reject stale frames from a previous run.

Run the [Orbit generation command and GUI steps](../skills/open-mograph/references/export-ae.md) from a clean checkout. Use the [binary creation instructions](../skills/open-mograph/references/native-aep.md) for the other route. Use separate empty output directories. Record actual comp size, fps and duration, layer order, second opacity key time, and text before/after. Retain the decoded frames and a JSON result per route. A missing desktop may yield a reproducible fixture and instructions, but leaves AE-01.1 open.

## Orbit bench

Build the monorepo and install the pinned native Python backend first. From the repository root, prepare a fresh bundle with the same storyboard for all routes:

```sh
python3 research/mograph/ae-orbit-prepare.py /path/to/new-orbit-bundle
```

The bundle contains the fixture, native Windows and macOS projects, the JSX exporter output, the export report, the existing Adobe snapshot script and SHA-256 digests. Both native files must survive a byte-identical round trip during preparation. Use a clean tracked checkout for qualification and keep the bundle as received. Native generation and byte comparison here prove the binary route only.

For each OS and route, use its own fresh evidence directory:

1. Copy the platform's native AEP to `Original.aep`. For the JSX route, run `Orbit.jsx` in a fresh empty project and save as `Original.aep`. Keep the original unchanged.
2. Open the saved original, run `Inspect.jsx` and save `Before.json`. Render displayed frame 20 (zero-based, 20/60 seconds) as `Before.png`. Keep the project at full resolution and use an opaque 8-bit RGB PNG in a fixed SDR color configuration.
3. Save to `Reopened.aep`, change the Headline text to `ORBIT EDITED`, and move its second opacity key to frame 32 at 100%. Leave the first key at frame zero. Save, close, reopen, run `Inspect.jsx` again and write `After.json`. Render the same displayed frame to `After.png`.
4. Create `host.json` in the evidence directory. Copy `revision` and `fixtureSha256` from the bundle manifest. Record `schemaVersion: 1`, `platform` (`windows` or `macos`), exact Adobe `build` (for example `24.0x55`), `renderer`, `route` (`native` or `jsx`), `frame: 20`, a `dependencies` string array (include font, color settings, OS version and plug-ins used) and an `artifacts` object mapping the six files above to their SHA-256 digests. Preserve snapshots and original project files privately. Share sanitized reports with the reviewer.
5. Run the verifier with Python 3.12 and FFmpeg on PATH:

```sh
python3 research/mograph/ae-orbit-verify.py /path/to/orbit-bundle /path/to/host-evidence
```

The verifier checks editable text, opacity timing, layer order, unaffected snapshot fields, immutable inputs and decoded pixels. At least 300 pixels within the test title region must change by at least eight RGB counts in any channel. The top-left 64×64 background patch must match exactly. Capture the operator's independent read-back and review the render before accepting it. A verifier pass means the files meet its predicates. The verifier cannot attest that Adobe produced the supplied files, and a different Adobe build is exploratory evidence for the candidate profile.

For AE-01.2 also repeat with a missing font and cancel a Save As in a fresh copy. Record what happens and compare the original project digest before and after each case. The current comparison checks the pair for the successful edit. The cancellation, missing-font and unavailable-host cases have separate operator evidence.
