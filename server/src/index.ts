import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { serve } from '@hono/node-server';

import { createApp } from './app.js';
import { createDatabase } from './db/sqlite.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.resolve(currentDir, '../data/lab.db');
const port = Number(process.env.PORT ?? 4000);

const db = createDatabase(dbPath);
const app = createApp(db);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`[backend-visual-lab] server listening on http://localhost:${info.port}`);
  console.log(`[backend-visual-lab] SQLite DB file: ${db.dbPath}`);
});
