import { describe, expect, it } from 'vitest';
import { readConfig } from '../src/config.ts';

describe('environment configuration', () => {
  it('defaults to loopback with an optional database', () => {
    expect(readConfig({})).toEqual({ API_HOST: '127.0.0.1', API_PORT: 3001 });
  });

  it('accepts a PostgreSQL connection URL and a numeric port', () => {
    const databaseUrl = 'postgresql://localhost/videokart';
    expect(readConfig({ API_PORT: '3100', DATABASE_URL: databaseUrl })).toEqual(
      {
        API_HOST: '127.0.0.1',
        API_PORT: 3100,
        DATABASE_URL: databaseUrl,
      },
    );
  });

  it('treats a blank database URL as unconfigured', () => {
    expect(readConfig({ DATABASE_URL: '' }).DATABASE_URL).toBeUndefined();
  });

  it.each(['0', '65536', '3.5', 'not-a-port'])(
    'rejects invalid API port %s',
    (API_PORT) => {
      expect(() => readConfig({ API_PORT })).toThrow(
        'Invalid environment configuration: API_PORT',
      );
    },
  );

  it('rejects a host outside the supported bind addresses', () => {
    expect(() => readConfig({ API_HOST: '192.0.2.1' })).toThrow(
      'Invalid environment configuration: API_HOST',
    );
  });

  it('rejects a non-PostgreSQL URL without echoing credentials', () => {
    expect(() =>
      readConfig({ DATABASE_URL: 'https://user:example@localhost/db' }),
    ).toThrow(/^Invalid environment configuration: DATABASE_URL$/);
  });
});
