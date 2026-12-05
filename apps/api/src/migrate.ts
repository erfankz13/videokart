import { fileURLToPath } from 'node:url';
import { runner } from 'node-pg-migrate';
import { readConfig } from './config.ts';

const { DATABASE_URL } = readConfig(process.env);
if (!DATABASE_URL)
  throw new Error('DATABASE_URL is required to run migrations.');

await runner({
  databaseUrl: {
    connectionString: DATABASE_URL,
    connectionTimeoutMillis: 5_000,
  },
  dir: fileURLToPath(new URL('../migrations', import.meta.url)),
  ignorePattern: '(?:\\..*|.*\\.md)',
  direction: 'up',
  migrationsTable: 'pgmigrations',
  singleTransaction: true,
});
