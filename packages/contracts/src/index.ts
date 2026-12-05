import { z } from 'zod';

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
