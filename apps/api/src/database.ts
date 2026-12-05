import { Pool } from 'pg';

export function createPool(connectionString: string) {
  const pool = new Pool({
    connectionString,
    connectionTimeoutMillis: 2_000,
    query_timeout: 2_000,
    statement_timeout: 2_000,
  });

  // pg emits errors for idle connections when PostgreSQL goes offline.
  pool.on('error', () => {
    console.error('An idle PostgreSQL connection was lost.');
  });

  return pool;
}
