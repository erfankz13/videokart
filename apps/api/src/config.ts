import { z } from 'zod';

const databaseUrlSchema = z.url({ protocol: /^postgres(ql)?$/ });

const environmentSchema = z.object({
  API_HOST: z.enum(['127.0.0.1', '0.0.0.0']).default('127.0.0.1'),
  API_PORT: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(65535))
    .default(3001),
  DATABASE_URL: z
    .union([z.literal('').transform(() => undefined), databaseUrlSchema])
    .optional(),
});

export function readConfig(environment: NodeJS.ProcessEnv) {
  const result = environmentSchema.safeParse(environment);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(`Invalid environment configuration: ${fields.join(', ')}`);
  }
  return result.data;
}
