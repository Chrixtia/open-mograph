# Security policy

## Reporting a vulnerability

Please use [private vulnerability reporting](https://github.com/Chrixtia/open-mograph/security/advisories/new) if available. If it is unavailable, contact the maintainer privately using the contact details in the [README](README.md). Do not publish exploit details, credentials, private projects, or sensitive fixtures in public issues or pull requests.

Include affected version or commit, operating system, relevant configuration, reproduction steps, impact and any proposed mitigation. Redact secrets and use a minimal original or licensed reproduction. The maintainer will assess reports and coordinate disclosure.

Security fixes target the current maintained default branch. Users of older commits should update when a fix is published; no support timeline or complete security guarantee is implied.

## Secure usage

- Use trusted sources for project files, presets, plugins and executable scripts. Review generated code before running it; the native AEP workflow is not a sandbox for untrusted files.
- Keep the MCP HTTP endpoint bound to loopback unless you have a separately secured deployment. Use authentication and TLS at the deployment boundary; avoid exposing it publicly.
- Never commit tokens, API keys, private AEP projects or undo journals.
- Review automated dependency updates and run all required CI checks before merging. Major updates should be reviewed individually. Dependency review and CodeQL supplement, but do not replace, human review and host-specific testing.
