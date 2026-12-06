# VideoKart

VideoKart is a Persian, mobile-first web application for creating a 9-second vertical
advertisement from 1–5 product photos and seller-provided specifications. The
approved browser rendering architecture uses HTML5 Canvas and MediaRecorder. Product
media stays in the browser.

Increment 1 provides the Aurora landing page at `/` and a local product editor
at `/studio`. The editor supports product photos, specifications, a static
portrait preview and seven-day IndexedDB drafts. See [the design brief](docs/ux.md).
The API connectivity diagnostic is available at `/diagnostics`.

## Stack and workspaces

VideoKart is a modular monolith in an npm workspaces monorepo. Use Node.js 24 LTS,
npm 11 or later, and the root lockfile.

| Path                 | Responsibility                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `apps/web`           | React, TypeScript, and Vite frontend with a development API proxy                          |
| `apps/api`           | Express 5 API, Zod environment validation, PostgreSQL 17 pool with pg, and node-pg-migrate |
| `packages/contracts` | Shared Zod runtime schemas and TypeScript types for public API responses                   |
| `packages/renderer`  | Independent TypeScript package for future browser rendering                                |
| `docs`               | Engineering and local development documentation                                            |
| `.github/workflows`  | GitHub Actions checks for pushes and pull requests                                         |

The repository uses strict TypeScript, ESLint, Prettier, and Vitest.

## Quick start

From the repository root with Node.js 24 and npm 11:

```sh
npm ci
npm run dev
```

Open `http://127.0.0.1:5173` on the machine running the application. The API
defaults to `http://127.0.0.1:3001`. PostgreSQL is optional for the studio
and health endpoint. Readiness reports HTTP 503 until a configured database
responds.

See the [development guide](docs/development.md) for Windows, Linux, and Codex
Cloud setup, PostgreSQL, commands, and verification. See
[Contributing](CONTRIBUTING.md) for the Git and review workflow.
