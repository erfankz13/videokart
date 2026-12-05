import {
  HEALTH_ROUTE,
  READY_ROUTE,
  type HealthResponse,
  type ReadinessResponse,
} from '@videokart/contracts';
import { Router } from 'express';

export type CheckDatabase = () => Promise<unknown>;

export function createStatusRouter(checkDatabase?: CheckDatabase) {
  const router = Router();
  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });

  router.get(HEALTH_ROUTE, (_request, response) => {
    response.json({ status: 'ok' } satisfies HealthResponse);
  });

  router.get(READY_ROUTE, async (_request, response) => {
    if (!checkDatabase) {
      response.status(503).json({
        status: 'not_ready',
        database: 'unconfigured',
      } satisfies ReadinessResponse);
      return;
    }

    try {
      await checkDatabase();
      response.json({
        status: 'ready',
        database: 'up',
      } satisfies ReadinessResponse);
    } catch {
      response.status(503).json({
        status: 'not_ready',
        database: 'down',
      } satisfies ReadinessResponse);
    }
  });

  return router;
}
