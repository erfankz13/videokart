import { describe, expect, it } from 'vitest';
import { healthResponseSchema, readinessResponseSchema } from '../src/index.js';

describe('API status contracts', () => {
  it('accepts the exact health shape', () => {
    expect(healthResponseSchema.safeParse({ status: 'ok' }).success).toBe(true);
    expect(
      healthResponseSchema.safeParse({ status: 'ok', database: 'up' }).success,
    ).toBe(false);
  });

  it.each([
    { status: 'ready', database: 'up' },
    { status: 'not_ready', database: 'down' },
    { status: 'not_ready', database: 'unconfigured' },
  ])('accepts the readiness response %o', (response) => {
    expect(readinessResponseSchema.safeParse(response).success).toBe(true);
  });

  it.each([
    { status: 'ready', database: 'down' },
    { status: 'not_ready', database: 'up' },
    { status: 'not_ready' },
  ])('rejects the inconsistent readiness response %o', (response) => {
    expect(readinessResponseSchema.safeParse(response).success).toBe(false);
  });
});
