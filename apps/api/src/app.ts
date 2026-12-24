import { randomUUID } from 'node:crypto';
import { adminRouter } from './admin.ts';
import { join } from 'node:path';
import { API_V1_PATH } from '@videokart/contracts';
import type { Pool } from 'pg';
import { createAuthRouter } from './auth-router.ts';
import { createQuotaRouter } from './quota-router.ts';
import express, { type ErrorRequestHandler } from 'express';
import { createStatusRouter, type CheckDatabase } from './status-router.ts';
import type { SmsOtpOptions } from './sms-provider.ts';
import { testRegistrationAvailable } from './test-registration.ts';

const handleError: ErrorRequestHandler = (_error, _request, response, next) => {
  if (response.headersSent) {
    next(_error);
    return;
  }

  const requestId = randomUUID();
  console.error(`Unexpected API error (request ${requestId}).`);
  response.status(500).json({ code: 'INTERNAL_ERROR', requestId });
};

export function createApp(
  checkDatabase?: CheckDatabase,
  pool?: Pool,
  development = false,
  webRoot?: string,
  demo = false,
  sandboxEnabled = false,
  demoCode?: string,
  demoPhone?: string,
  smsOtp?: SmsOtpOptions,
  testRegistrationPhone?: string,
  adminKey = process.env['VIDEOKART_ADMIN_KEY'],
) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(API_V1_PATH, createStatusRouter(checkDatabase));
  app.get(API_V1_PATH + '/presentation', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ enabled: demo });
  });
  if (pool) {
    app.use(express.json({ limit: '8kb' }));
    app.use(API_V1_PATH + '/admin', adminRouter(pool, adminKey));
    app.use(
      API_V1_PATH,
      createAuthRouter(
        pool,
        development,
        demoCode,
        demoPhone,
        smsOtp,
        testRegistrationPhone,
      ),
    );
    app.use(
      API_V1_PATH,
      createQuotaRouter(
        pool,
        sandboxEnabled,
        !development || Boolean(smsOtp),
        testRegistrationAvailable(smsOtp, testRegistrationPhone, demoCode),
      ),
    );
  }
  if (webRoot) {
    // Serve the SPA shell for every client-side route.
    app.get(
      [
        '/',
        '/studio',
        '/diagnostics',
        '/pricing',
        '/account',
        '/admin',
        '/terms',
        '/privacy',
        '/refund',
      ],
      (_request, response) => {
        response.set('Cache-Control', 'no-cache');
        response.sendFile('index.html', { root: webRoot });
      },
    );
    app.use(
      '/assets',
      express.static(join(webRoot, 'assets'), {
        immutable: true,
        maxAge: '1y',
      }),
    );
    app.use(express.static(webRoot, { index: false, redirect: false }));
  }
  app.use((_request, response) => {
    response.status(404).json({ code: 'NOT_FOUND', requestId: randomUUID() });
  });
  app.use(handleError);
  return app;
}
