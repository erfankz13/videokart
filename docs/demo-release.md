# Demo release

## Local release rehearsal

Use Node.js 24 and PostgreSQL 17. Start from the approved release branch.
For local development, create `.env` from `.env.example` if it does not exist.

```powershell
npm.cmd ci
docker compose up -d --wait db
npm.cmd run db:migrate
npm.cmd run check
$env:VIDEOKART_SERVE_WEB = '1'
$env:VIDEOKART_DEV_OTP = '1'
npm.cmd start -w @videokart/api
```

Open `http://127.0.0.1:3001/studio`. Use a disposable demo database and a
test number. Check readiness at `/api/v1/ready`, then build and download a
free video, complete a sandbox upgrade, and download a paid video.

## Hosted review

Build with `npm ci` and `npm run build`. Supply `DATABASE_URL` from the
host secret store and run `npm run db:migrate` once before starting the API.
Set `VIDEOKART_SERVE_WEB=1`, `NODE_ENV=production`, and the host's listening
address and port through `API_HOST` and `API_PORT`. Terminate HTTPS at the
hosting platform. Use `/api/v1/health` for liveness and `/api/v1/ready` for
readiness. Do not expose PostgreSQL publicly.

Public mode keeps the development OTP and sandbox actions disabled.
For a remote checkout demonstration with the current local OTP flow,
run the local release configuration behind a private tunnel accessible
only to the owner, with a separate demo database. A shared, internet-facing
checkout demo requires a deployment-specific authentication design.

Before sharing the link, verify HTTPS, direct navigation to `/studio`,
readiness, and the intended access rules. Keep the previous application
revision available for rollback and take a database snapshot before
migrating. Review schema compatibility before rolling back application code.
