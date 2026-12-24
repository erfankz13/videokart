import { z } from 'zod';

// Avoid dynamic code generation under the browser's script policy.
if ('document' in globalThis) z.config({ jitless: true });

export const API_V1_PATH = '/api/v1';
export const HEALTH_ROUTE = '/health';
export const READY_ROUTE = '/ready';

export const healthResponseSchema = z.strictObject({
  status: z.literal('ok'),
});

export const readinessResponseSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ready'), database: z.literal('up') }),
  z.strictObject({
    status: z.literal('not_ready'),
    database: z.enum(['down', 'unconfigured']),
  }),
]);

export type HealthResponse = z.infer<typeof healthResponseSchema>;
export type ReadinessResponse = z.infer<typeof readinessResponseSchema>;

export function passwordRequirements(password: string) {
  return {
    length: [...password].length >= 8 && password.length <= 128,
    lowercase: /\p{Ll}/u.test(password),
    uppercase: /\p{Lu}/u.test(password),
    number: /\p{Nd}/u.test(password),
    special: /[\p{P}\p{S}]/u.test(password),
  };
}
