import { Hono } from 'hono';

import type { LabDatabase } from '../db/sqlite.js';

export interface Stage3ProductRow {
  id: number;
  sku: string;
  name: string;
  category: string;
  price: number;
}

const CATEGORIES: ReadonlyArray<string> = [
  '전자기기',
  '도서',
  '생활용품',
  '패션',
  '식품',
  '스포츠',
];

function clampSeedCount(raw: unknown): number {
  const num = typeof raw === 'number' && Number.isFinite(raw) ? raw : 100000;
  return Math.round(Math.min(100000, Math.max(1000, num)));
}

async function parseJsonObject(req: { json: () => Promise<unknown> }): Promise<Record<string, unknown>> {
  try {
    const parsed: unknown = await req.json();
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

function toProductRow(raw: Record<string, unknown>): Stage3ProductRow {
  return {
    id: Number(raw.id),
    sku: String(raw.sku),
    name: String(raw.name),
    category: String(raw.category),
    price: Number(raw.price),
  };
}

export function createStage3Router(db: LabDatabase): Hono {
  db.raw.exec(`
    CREATE TABLE IF NOT EXISTS stage3_products_no_idx (
      id INTEGER PRIMARY KEY,
      sku TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS stage3_products_with_idx (
      id INTEGER PRIMARY KEY,
      sku TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_stage3_sku ON stage3_products_with_idx(sku);
  `);

  const router = new Hono();

  router.get('/status', (c) => {
    const countRow = db.raw
      .prepare('SELECT COUNT(*) as count FROM stage3_products_with_idx')
      .get() as Record<string, unknown> | undefined;
    const rowCount = Number(countRow?.count ?? 0);

    return c.json(
      {
        ok: true,
        rowCount,
        seeded: rowCount > 0,
      },
      200,
    );
  });

  router.post('/seed', async (c) => {
    const body = await parseJsonObject(c.req);
    const count = clampSeedCount(body.count);

    const started = performance.now();
    db.raw.exec('BEGIN IMMEDIATE');
    try {
      db.raw.exec('DELETE FROM stage3_products_no_idx');
      db.raw.exec('DELETE FROM stage3_products_with_idx');
      db.raw.exec('DROP INDEX IF EXISTS idx_stage3_sku');

      const insertNoIdx = db.raw.prepare(
        'INSERT INTO stage3_products_no_idx (id, sku, name, category, price) VALUES (?, ?, ?, ?, ?)',
      );
      const insertWithIdx = db.raw.prepare(
        'INSERT INTO stage3_products_with_idx (id, sku, name, category, price) VALUES (?, ?, ?, ?, ?)',
      );

      const categoryCount = CATEGORIES.length;
      for (let i = 1; i <= count; i += 1) {
        const sku = `SKU-${String(i).padStart(6, '0')}`;
        const category = CATEGORIES[(i - 1) % categoryCount] ?? '기타';
        const name = `${category} 상품 #${i}`;
        const price = (((i * 137) % 150) + 10) * 1000;

        insertNoIdx.run(i, sku, name, category, price);
        insertWithIdx.run(i, sku, name, category, price);
      }

      db.raw.exec('CREATE INDEX IF NOT EXISTS idx_stage3_sku ON stage3_products_with_idx(sku)');
      db.raw.exec('COMMIT');
    } catch (error) {
      db.raw.exec('ROLLBACK');
      throw error;
    }

    const durationMs = Number((performance.now() - started).toFixed(2));

    return c.json(
      {
        ok: true,
        rowCount: count,
        durationMs,
      },
      200,
    );
  });

  router.get('/search', (c) => {
    const sku = (c.req.query('sku') ?? '').trim();
    const indexed = c.req.query('indexed') === 'true';
    const table = indexed ? 'stage3_products_with_idx' : 'stage3_products_no_idx';
    const sql = `SELECT id, sku, name, category, price FROM ${table} WHERE sku = ?`;

    const planRows = db.raw
      .prepare(`EXPLAIN QUERY PLAN ${sql}`)
      .all(sku) as Array<Record<string, unknown>>;
    const explainPlan = planRows.map((row) => String(row.detail ?? ''));

    const stmt = db.raw.prepare(sql);
    const iterations = 5;
    let firstDurationMs = 0;
    let totalDurationMs = 0;
    let lastRawRow: Record<string, unknown> | undefined;

    for (let i = 0; i < iterations; i += 1) {
      const iterStart = performance.now();
      lastRawRow = stmt.get(sku) as Record<string, unknown> | undefined;
      const elapsed = performance.now() - iterStart;
      if (i === 0) {
        firstDurationMs = elapsed;
      }
      totalDurationMs += elapsed;
    }

    const durationMs = Number(firstDurationMs.toFixed(4));
    const avgDurationMs = Number((totalDurationMs / iterations).toFixed(4));
    const found = lastRawRow ? toProductRow(lastRawRow) : null;

    return c.json(
      {
        ok: true,
        indexed,
        sku,
        table,
        found,
        durationMs,
        avgDurationMs,
        explainPlan,
        sql,
      },
      200,
    );
  });

  return router;
}
