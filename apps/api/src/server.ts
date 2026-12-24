import { accessSync, constants } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { readConfig } from './config.ts';
import { createPool } from './database.ts';
import { createSmsProvider } from './sms-provider.ts';

const config = readConfig(process.env);
const webRoot =
  process.env['VIDEOKART_SERVE_WEB'] === '1'
    ? fileURLToPath(new URL('../../web/dist/', import.meta.url))
    : undefined;
if (webRoot) accessSync(webRoot + 'index.html', constants.R_OK);
const pool = config.DATABASE_URL ? createPool(config.DATABASE_URL) : undefined;
const app = createApp(
  pool ? () => pool.query('SELECT 1') : undefined,
  pool,
  config.API_HOST === '127.0.0.1' &&
    process.env['VIDEOKART_DEV_OTP'] === '1' &&
    process.env['NODE_ENV'] !== 'production',
  webRoot,
  process.env['VIDEOKART_PRESENTATION'] === '1',
  process.env['VIDEOKART_SANDBOX_ENABLED'] === '1',
  process.env['VIDEOKART_DEMO_CODE'],
  process.env['VIDEOKART_DEMO_PHONE'],
  createSmsProvider(process.env),
  process.env['VIDEOKART_TEST_REGISTRATION_PHONE'],
);
const server = app.listen(config.API_PORT, config.API_HOST, () => {
  console.info(
    `VideoKart API listening on http://${config.API_HOST}:${config.API_PORT}`,
  );
});

function closeServer() {
  return new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

let stopping = false;

async function shutdown(signal: NodeJS.Signals) {
  if (stopping) return;
  stopping = true;
  console.info(
    `Received ${signal}. Closing the HTTP server and database pool.`,
  );

  const deadline = setTimeout(() => {
    console.error('Graceful shutdown timed out.');
    process.exit(1);
  }, 10_000);
  deadline.unref();

  try {
    await closeServer();
    await pool?.end();
  } catch {
    console.error('The API could not shut down cleanly.');
    process.exitCode = 1;
  } finally {
    clearTimeout(deadline);
  }
}

server.once('error', (error: NodeJS.ErrnoException) => {
  console.error(
    `The API could not listen on port ${config.API_PORT} (${error.code ?? 'unknown error'}).`,
  );
  process.exitCode = 1;
  void pool?.end();
});

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
