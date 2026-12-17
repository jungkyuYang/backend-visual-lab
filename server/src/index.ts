import { serve } from '@hono/node-server';

import { createApp } from './app.js';
import { loadServerConfig } from './config/env.js';
import { createDatabase } from './db/sqlite.js';

const config = loadServerConfig();
const db = createDatabase(config.dbPath);
const app = createApp(db, {
  environment: config.nodeEnv,
  corsOrigin: config.corsOrigin,
  staticWebDir: config.staticWebDir,
  logRequests: config.logRequests,
});

const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(
    `[backend-visual-lab] server listening on http://localhost:${info.port} (env=${config.nodeEnv})`,
  );
  console.log(`[backend-visual-lab] SQLite DB file: ${db.dbPath}`);
});

let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[backend-visual-lab] received ${signal}, shutting down gracefully...`);

  server.close((closeErr) => {
    try {
      db.close();
    } catch (dbErr) {
      console.error('[backend-visual-lab] error while closing SQLite DB:', dbErr);
    }

    if (closeErr) {
      console.error('[backend-visual-lab] error while closing HTTP server:', closeErr);
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
