import fs from 'node:fs';
import path from 'node:path';

import type { ApiErrorResponse, HealthResponse } from '@backend-visual-lab/shared';
import { Hono } from 'hono';
import { cors } from 'hono/cors';

import type { LabDatabase } from './db/sqlite.js';
import { AppError } from './http/errors.js';
import {
  createRequestContextMiddleware,
  securityHeadersMiddleware,
  type AppVariables,
} from './http/middleware.js';
import { createStaticAssetMiddleware } from './http/static-assets.js';
import { createBlueprintsRouter } from './stages/blueprints/index.js';
import { createStage0Router } from './stages/stage0-http-db.js';
import { createStage1Router } from './stages/stage1-event-loop.js';
import { createStage2Router } from './stages/stage2-auth.js';
import { createStage3Router } from './stages/stage3-index.js';
import { createStage4Router } from './stages/stage4-transaction.js';
import { createStage5Router } from './stages/stage5-idempotency.js';
import { createStage6Router } from './stages/stage6-scale.js';
import { createStage7Router } from './stages/stage7-architecture/index.js';

export interface CreateAppOptions {
  readonly environment?: string;
  readonly corsOrigin?: string;
  readonly staticWebDir?: string;
  readonly logRequests?: boolean;
}

export function createApp(
  db: LabDatabase,
  options: CreateAppOptions = {},
): Hono<{ Variables: AppVariables }> {
  const app = new Hono<{ Variables: AppVariables }>();
  const environment = options.environment ?? process.env.NODE_ENV ?? 'development';
  const corsOrigin = options.corsOrigin ?? '*';
  const logRequests = options.logRequests ?? false;

  app.use('*', createRequestContextMiddleware(logRequests));
  app.use('*', securityHeadersMiddleware);
  app.use('/api/*', cors({ origin: corsOrigin }));

  app.get('/api/health', (c) => {
    const payload: HealthResponse = {
      ok: true,
      service: 'backend-visual-lab',
      environment,
      stages: [0, 1, 2, 3, 4, 5, 6, 7],
      dbPath: db.dbPath,
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
    return c.json(payload);
  });

  app.route('/api/blueprints', createBlueprintsRouter());
  app.route('/api/stage0', createStage0Router(db));
  app.route('/api/stage1', createStage1Router());
  app.route('/api/stage2', createStage2Router(db));
  app.route('/api/stage3', createStage3Router(db));
  app.route('/api/stage4', createStage4Router(db));
  app.route('/api/stage5', createStage5Router(db));
  app.route('/api/stage6', createStage6Router());
  app.route('/api/stage7', createStage7Router(db));

  // Optional production static frontend serving (serves built Vite bundle on the same port)
  if (options.staticWebDir) {
    const indexHtmlPath = path.join(options.staticWebDir, 'index.html');
    if (fs.existsSync(indexHtmlPath)) {
      const indexHtmlContent = fs.readFileSync(indexHtmlPath, 'utf-8');

      app.use('/assets/*', createStaticAssetMiddleware(options.staticWebDir));
      app.get('/', (c) => c.html(indexHtmlContent));
      app.get('*', async (c, next) => {
        if (c.req.path.startsWith('/api/')) {
          return next();
        }
        return c.html(indexHtmlContent);
      });
    }
  }

  app.notFound((c) => {
    const body: ApiErrorResponse = {
      ok: false,
      code: 'NOT_FOUND',
      requestId: c.get('requestId'),
      message: `요청한 경로를 찾을 수 없습니다: ${c.req.method} ${c.req.path}`,
    };
    return c.json(body, 404);
  });

  app.onError((err, c) => {
    const requestId = c.get('requestId');
    if (err instanceof AppError) {
      const body: ApiErrorResponse = {
        ok: false,
        code: err.code,
        requestId,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      };
      return c.json(body, err.status);
    }

    console.error(
      `[backend-visual-lab][${requestId}] Unhandled error on ${c.req.method} ${c.req.path}:`,
      err,
    );
    const body: ApiErrorResponse = {
      ok: false,
      code: 'INTERNAL_SERVER_ERROR',
      requestId,
      message: '서버 내부 처리 중 예기치 않은 오류가 발생했습니다.',
    };
    return c.json(body, 500);
  });

  return app;
}
