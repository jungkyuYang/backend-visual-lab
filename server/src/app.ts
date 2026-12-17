import crypto from 'node:crypto';

import { Hono } from 'hono';
import { cors } from 'hono/cors';

import type { LabDatabase } from './db/sqlite.js';
import { createBlueprintsRouter } from './stages/blueprints/index.js';
import { createStage0Router } from './stages/stage0-http-db.js';
import { createStage1Router } from './stages/stage1-event-loop.js';
import { createStage2Router } from './stages/stage2-auth.js';
import { createStage3Router } from './stages/stage3-index.js';
import { createStage4Router } from './stages/stage4-transaction.js';
import { createStage5Router } from './stages/stage5-idempotency.js';
import { createStage6Router } from './stages/stage6-scale.js';
import { createStage7Router } from './stages/stage7-architecture/index.js';

export function createApp(db: LabDatabase): Hono {
  const app = new Hono();

  app.use('/api/*', cors());

  app.get('/api/health', (c) =>
    c.json({
      ok: true,
      service: 'backend-visual-lab',
      stages: [0, 1, 2, 3, 4, 5, 6, 7],
      dbPath: db.dbPath,
      timestamp: new Date().toISOString(),
    }),
  );

  app.route('/api/blueprints', createBlueprintsRouter());
  app.route('/api/stage0', createStage0Router(db));
  app.route('/api/stage1', createStage1Router());
  app.route('/api/stage2', createStage2Router(db));
  app.route('/api/stage3', createStage3Router(db));
  app.route('/api/stage4', createStage4Router(db));
  app.route('/api/stage5', createStage5Router(db));
  app.route('/api/stage6', createStage6Router());
  app.route('/api/stage7', createStage7Router(db));

  app.notFound((c) =>
    c.json(
      {
        ok: false,
        code: 'NOT_FOUND',
        message: `요청한 경로를 찾을 수 없습니다: ${c.req.method} ${c.req.path}`,
      },
      404,
    ),
  );

  app.onError((err, c) => {
    const requestId = crypto.randomUUID().slice(0, 8);
    console.error(`[backend-visual-lab][${requestId}] Unhandled error on ${c.req.method} ${c.req.path}:`, err);
    return c.json(
      {
        ok: false,
        code: 'INTERNAL_SERVER_ERROR',
        requestId,
        message: '서버 내부 처리 중 예기치 않은 오류가 발생했습니다.',
      },
      500,
    );
  });

  return app;
}
