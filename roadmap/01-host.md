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
