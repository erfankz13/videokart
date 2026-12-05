# Contributing to VideoKart

Read [AGENTS.md](AGENTS.md) and the approved phase scope before making changes.
Keep changes small enough to review, and describe the behavior and evidence
for each increment.

- Use `main` for integration and a short-lived branch for review. In
  Codex-managed checkouts, keep the platform-assigned branch and follow its
  review workflow.
- Preserve existing work and avoid rewriting shared history.
- Use English Conventional Commits such as `feat: add API readiness probe`.
- Use the root workspace lockfile and commit it with dependency changes.
- Run `npm run check` and report which integration checks were exercised.
- Keep secrets out of Git. Put non-secret examples in `.env.example`.

Before integration, have the proposed changes reviewed against the current
phase. For environment setup and test commands, see the
[development guide](docs/development.md).
