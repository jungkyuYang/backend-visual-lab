import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

export interface OrderRow {
  id: number;
  menu: string;
  quantity: number;
  customer: string;
  created_at: string;
}

export interface SqlExecutionLog {
  sql: string;
  params: ReadonlyArray<string | number>;
  durationMs: number;
  affectedRows: number;
}

export interface LabDatabase {
  readonly dbPath: string;
  readonly raw: DatabaseSync;
  listOrders(): { rows: OrderRow[]; sqlLog: SqlExecutionLog };
  findOrderById(id: number): { row: OrderRow | null; sqlLog: SqlExecutionLog };
  insertOrder(input: { menu: string; quantity: number; customer: string }): {
    row: OrderRow;
    sqlLog: SqlExecutionLog;
  };
  deleteOrderById(id: number): { deleted: boolean; sqlLog: SqlExecutionLog };
  resetOrders(): { rows: OrderRow[]; sqlLog: SqlExecutionLog };
  close(): void;
}

function toOrderRow(raw: Record<string, unknown>): OrderRow {
  return {
    id: Number(raw.id),
    menu: String(raw.menu),
    quantity: Number(raw.quantity),
    customer: String(raw.customer),
    created_at: String(raw.created_at),
  };
}

function measureMs(start: number): number {
  return Number((performance.now() - start).toFixed(3));
}

export function createDatabase(dbPath: string = ':memory:'): LabDatabase {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      menu TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      customer TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const countRow = db.prepare('SELECT COUNT(*) as count FROM orders').get() as
    | { count?: number }
    | undefined;
  if ((countRow?.count ?? 0) === 0) {
    const seedStmt = db.prepare(
      'INSERT INTO orders (menu, quantity, customer, created_at) VALUES (?, ?, ?, ?)',
    );
    const now = new Date().toISOString();
    seedStmt.run('아메리카노', 1, '정규', now);
    seedStmt.run('바닐라 라떼', 2, '지민', now);
  }

  const runSelectAll = (): { rows: OrderRow[]; sqlLog: SqlExecutionLog } => {
    const sql = 'SELECT id, menu, quantity, customer, created_at FROM orders ORDER BY id DESC';
    const start = performance.now();
    const rawRows = db.prepare(sql).all() as Array<Record<string, unknown>>;
    const rows = rawRows.map(toOrderRow);
    return {
      rows,
      sqlLog: { sql, params: [], durationMs: measureMs(start), affectedRows: rows.length },
    };
  };

  return {
    dbPath,
    raw: db,

    listOrders: runSelectAll,

    findOrderById(id: number) {
      const sql = 'SELECT id, menu, quantity, customer, created_at FROM orders WHERE id = ?';
      const params: SQLInputValue[] = [id];
      const start = performance.now();
      const raw = db.prepare(sql).get(...params) as Record<string, unknown> | undefined;
      const row = raw ? toOrderRow(raw) : null;
      return {
        row,
        sqlLog: {
          sql,
          params: [id],
          durationMs: measureMs(start),
          affectedRows: row ? 1 : 0,
        },
      };
    },

    insertOrder(input) {
      const sql =
        'INSERT INTO orders (menu, quantity, customer, created_at) VALUES (?, ?, ?, ?)';
      const createdAt = new Date().toISOString();
      const params = [input.menu, input.quantity, input.customer, createdAt] as const;
      const start = performance.now();
      const result = db.prepare(sql).run(...params);
      const durationMs = measureMs(start);
      const insertedId = Number(result.lastInsertRowid);
      return {
        row: {
          id: insertedId,
          menu: input.menu,
          quantity: input.quantity,
          customer: input.customer,
          created_at: createdAt,
        },
        sqlLog: {
          sql,
          params: [...params],
          durationMs,
          affectedRows: Number(result.changes),
        },
      };
    },

    deleteOrderById(id: number) {
      const sql = 'DELETE FROM orders WHERE id = ?';
      const start = performance.now();
      const result = db.prepare(sql).run(id);
      const deleted = Number(result.changes) > 0;
      return {
        deleted,
        sqlLog: {
          sql,
          params: [id],
          durationMs: measureMs(start),
          affectedRows: Number(result.changes),
        },
      };
    },

    resetOrders() {
      const start = performance.now();
      db.exec('DELETE FROM orders');
      db.exec("DELETE FROM sqlite_sequence WHERE name = 'orders'");
      const seedStmt = db.prepare(
        'INSERT INTO orders (menu, quantity, customer, created_at) VALUES (?, ?, ?, ?)',
      );
      const now = new Date().toISOString();
      seedStmt.run('아메리카노', 1, '정규', now);
      seedStmt.run('바닐라 라떼', 2, '지민', now);
      const { rows } = runSelectAll();
      return {
        rows,
        sqlLog: {
          sql: 'DELETE FROM orders; -- 기본 샘플 주문 2건 재적재',
          params: [],
          durationMs: measureMs(start),
          affectedRows: rows.length,
        },
      };
    },

    close() {
      db.close();
    },
  };
}
