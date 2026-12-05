# Database migrations

Place versioned SQL migrations here once the corresponding data model is approved.
Use names such as `20270101000000000-describe-the-change.sql` (UTC date and time) and
the `-- Up Migration` and `-- Down Migration` sections supported by node-pg-migrate.
Keep applied migrations immutable and add a new file to change an existing schema.

Run `npm run db:migrate` from the repository root with `DATABASE_URL` set. The runner
maintains the `pgmigrations` metadata table. The first run can create that table
without applying any SQL files.
