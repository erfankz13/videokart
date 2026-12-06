# Development guide

Run these commands from the repository root. Node.js 24 and npm 11 or later are required.
Docker Compose v2 is optional. Verify tools with `node --version`, `npm --version`
and, if using containers, `docker compose version`.

## Windows 11 PowerShell

Install Node.js 24 LTS with its bundled npm or select version 24 through your
Windows Node version manager. For the optional database, start Docker Desktop in
Linux-container mode. Install project dependencies and prepare local configuration:

```powershell
npm ci
Copy-Item .env.example .env
docker compose up -d --wait db
npm run db:migrate
npm run dev
```

Open `http://127.0.0.1:5173`. For an API-only setup, omit the copy, Compose, and
migration commands. If PowerShell's execution policy blocks `npm.ps1`, use
`npm.cmd` for the same commands.

## Linux and Codex Cloud

Use the existing project checkout. In Codex Cloud that is normally
`/workspace/videokart`. Select Node.js 24 using your installed version manager
(`nvm use` reads `.nvmrc`). Run:

```sh
npm ci
cp .env.example .env
docker compose up -d --wait db
npm run db:migrate
npm run dev
```

An API-only setup needs `npm ci` and `npm run dev` with `DATABASE_URL` unset.
Use `curl --fail http://127.0.0.1:5173/api/v1/health` inside the cloud machine to
verify the proxy. Use Codex's private service preview or SSH forwarding when you
need to open the running page outside that machine.

## Environment variables

The API reads the optional root `.env` file. Explicit process variables take
precedence. Restart both development services after changing the API port.
Keep credentials in local environment configuration or the runtime secret store.

| Variable            | Default or purpose                                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `API_HOST`          | `127.0.0.1`. Use `0.0.0.0` only when intentionally exposing the API listener.                                          |
| `API_PORT`          | `3001`. Vite forwards `/api` to this port on loopback.                                                                 |
| `DATABASE_URL`      | Optional PostgreSQL connection URL. Required by `npm run db:migrate`. An empty value leaves the database unconfigured. |
| `POSTGRES_USER`     | Compose development role, default `videokart`.                                                                         |
| `POSTGRES_PASSWORD` | Compose development-only password, default `videokart-local-only`.                                                     |
| `POSTGRES_DB`       | Compose development database, default `videokart`.                                                                     |
| `POSTGRES_PORT`     | Compose loopback host port, default `5432`.                                                                            |

If a database port is occupied, set `POSTGRES_PORT` and update `DATABASE_URL`
to match. Percent-encode special characters in connection URL credentials.
The sample credentials are for a disposable local database.

## PostgreSQL 17

Compose runs the database on loopback with a named volume. Use `docker compose
ps` to inspect its health and `docker compose down` to stop it while retaining
the volume. The role and password initialization values apply to a new volume.
For an existing volume, change the role credentials inside PostgreSQL and
update the app connection URL together.

For a native installation, start PostgreSQL 17 and use `psql` with a local
administrator account to create a database and its dedicated role:

```sql
CREATE ROLE videokart LOGIN;
\password videokart
CREATE DATABASE videokart OWNER videokart;
```

Set `DATABASE_URL` in the root `.env` with the password you entered, then run
`npm run db:migrate`. Both setups use the same migration directory and the
`pgmigrations` metadata table. Phase 3 ships no business migrations.

## Commands and checks

| Command                | Purpose                                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `npm run dev`          | Build shared packages, then start the API and frontend together.                              |
| `npm run dev:web`      | Build shared packages and start the frontend.                                                 |
| `npm run dev:api`      | Build shared packages and start the API with watch mode.                                      |
| `npm run build`        | Build shared packages and the API into workspace `dist` directories, then bundle the web app. |
| `npm run typecheck`    | Type-check all workspaces, including tests.                                                   |
| `npm run lint`         | Lint source, tests, and executable configuration files.                                       |
| `npm run format`       | Format project files.                                                                         |
| `npm run format:check` | Check formatting.                                                                             |
| `npm run test`         | Run the Vitest suite once.                                                                    |
| `npm run check`        | Check formatting, lint, types, tests, and production builds.                                  |
| `npm run db:migrate`   | Apply pending SQL migrations.                                                                 |

The dev commands build shared packages once before startup. Rebuild them
with `npm run build:packages` after shared source changes. The test suite
runs without PostgreSQL using substitute probes for database outcomes. For an
integration check, use a real database and verify that `GET /api/v1/ready`
returns HTTP 200 with `database: "up"`. Stop the local database and verify
readiness returns HTTP 503 with `database: "down"`. With no database URL it
returns HTTP 503 with `database: "unconfigured"`. In all three cases,
`GET /api/v1/health` returns HTTP 200 while the API is serving requests.

GitHub Actions runs `npm ci` and the same quality checks as `npm run check`.
Check changes from a fresh dependency installation before requesting review.

## Local product editor and Chromium review

On Windows 11 PowerShell run `npm ci` and `npm run dev:web` in the repository
root. Open `http://127.0.0.1:5173/studio`. No database or API process is
required for the landing, product editor, or draft storage. Run `npm run check`
from a second terminal for the automated suite.

With Chrome or Chromium installed, run the real-browser smoke check in the
second terminal. Set the executable path to your actual browser installation:

```powershell
$env:CHROMIUM_PATH = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
$env:SCREENSHOT_DIR = "$env:TEMP\videokart-i1-review"
npm run smoke -w @videokart/web
```

On Linux the same npm command defaults to `/usr/bin/chromium`. The smoke check
uses its own browser profile and local image fixtures. Set `STUDIO_URL` to
test a different local development or preview port. It writes the review
screenshots to the system temporary directory unless `SCREENSHOT_DIR` is set.
