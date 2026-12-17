import { Hono } from 'hono';
import { cors } from 'hono/cors';

import type { LabDatabase } from './db/sqlite.js';
import { createStage0Router } from './stages/stage0-http-db.js';

export function createApp(db: LabDatabase): Hono {
  const app = new Hono();

  app.use('/api/*', cors());

  app.get('/api/health', (c) =>
    c.json({
      ok: true,
      service: 'backend-visual-lab',
      dbPath: db.dbPath,
      timestamp: new Date().toISOString(),
    }),
  );

  app.route('/api/stage0', createStage0Router(db));

  return app;
}
