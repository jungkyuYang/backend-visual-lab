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

  return app;
}
