import { Hono } from 'hono';

import type { LabDatabase } from '../db/sqlite.js';

export interface Stage5Payment {
  id: number;
  order_name: string;
  amount: number;
  idempotency_key: string | null;
  created_at: string;
}

interface InFlightResult {
  statusCode: number;
  body: Record<string, unknown>;
}

const DEFAULT_ORDER_NAME = '환전 카드 충전';
const DEFAULT_AMOUNT = 50000;
const SIMULATED_PG_DELAY_MS = 25;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function toPaymentRow(row: Record<string, unknown>): Stage5Payment {
  return {
    id: Number(row.id),
    order_name: String(row.order_name),
    amount: Number(row.amount),
    idempotency_key: row.idempotency_key === null ? null : String(row.idempotency_key),
    created_at: String(row.created_at),
  };
}

type ParsedPaymentInput =
  | { ok: true; orderName: string; amount: number }
  | { ok: false; error: string };

async function parsePaymentInput(req: Request): Promise<ParsedPaymentInput> {
  const text = await req.text();
  if (text.trim().length === 0) {
    return { ok: true, orderName: DEFAULT_ORDER_NAME, amount: DEFAULT_AMOUNT };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: '유효한 JSON 본문이 필요합니다.' };
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return { ok: false, error: 'JSON 객체 형식이 필요합니다.' };
  }

  const record = parsed as Record<string, unknown>;

  let orderName = DEFAULT_ORDER_NAME;
  if (record.orderName !== undefined) {
    if (typeof record.orderName !== 'string' || record.orderName.trim().length === 0) {
      return { ok: false, error: '주문 이름(orderName)은 비어있지 않은 문자열이어야 합니다.' };
    }
    orderName = record.orderName.trim();
  }

  let amount = DEFAULT_AMOUNT;
  if (record.amount !== undefined) {
    if (
      typeof record.amount !== 'number' ||
      !Number.isInteger(record.amount) ||
      record.amount <= 0
    ) {
      return { ok: false, error: '결제 금액(amount)은 1 이상의 정수여야 합니다.' };
    }
    amount = record.amount;
  }

  return { ok: true, orderName, amount };
}

function parseStoredJson(jsonText: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(jsonText);
  if (typeof parsed === 'object' && parsed !== null) {
    return parsed as Record<string, unknown>;
  }
  return { ok: true };
}

export function createStage5Router(db: LabDatabase): Hono {
  const router = new Hono();
  const inFlight = new Map<string, Promise<InFlightResult>>();

  db.raw.exec(`
    CREATE TABLE IF NOT EXISTS stage5_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_name TEXT NOT NULL,
      amount INTEGER NOT NULL,
      idempotency_key TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stage5_idempotency_keys (
      key TEXT PRIMARY KEY,
      status_code INTEGER NOT NULL,
      response_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const readPayments = (): Stage5Payment[] => {
    const rows = db.raw
      .prepare(
        'SELECT id, order_name, amount, idempotency_key, created_at FROM stage5_payments ORDER BY id DESC',
      )
      .all() as Array<Record<string, unknown>>;
    return rows.map(toPaymentRow);
  };

  const findStoredResponse = (key: string): Record<string, unknown> | null => {
    const row = db.raw
      .prepare('SELECT response_json FROM stage5_idempotency_keys WHERE key = ?')
      .get(key) as Record<string, unknown> | undefined;
    if (!row || typeof row.response_json !== 'string') {
      return null;
    }
    return parseStoredJson(row.response_json);
  };

  router.get('/payments', (c) => {
    const payments = readPayments();
    const totalCharged = payments.reduce((sum, item) => sum + item.amount, 0);
    return c.json(
      {
        ok: true,
        payments,
        totalCharged,
        count: payments.length,
      },
      200,
    );
  });

  router.post('/reset', (c) => {
    db.raw.exec('BEGIN IMMEDIATE');
    try {
      db.raw.exec('DELETE FROM stage5_payments');
      db.raw.exec("DELETE FROM sqlite_sequence WHERE name = 'stage5_payments'");
      db.raw.exec('DELETE FROM stage5_idempotency_keys');
      db.raw.exec('COMMIT');
    } catch (err) {
      try {
        db.raw.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure when no transaction is active.
      }
      throw err;
    }
    inFlight.clear();

    return c.json(
      {
        ok: true,
        payments: [],
        totalCharged: 0,
        count: 0,
      },
      200,
    );
  });

  router.post('/pay/naive', async (c) => {
    const parsed = await parsePaymentInput(c.req.raw);
    if (!parsed.ok) {
      return c.json({ ok: false, error: parsed.error }, 400);
    }

    await sleep(SIMULATED_PG_DELAY_MS);

    const createdAt = new Date().toISOString();
    const result = db.raw
      .prepare(
        'INSERT INTO stage5_payments (order_name, amount, idempotency_key, created_at) VALUES (?, ?, NULL, ?)',
      )
      .run(parsed.orderName, parsed.amount, createdAt);

    const payment: Stage5Payment = {
      id: Number(result.lastInsertRowid),
      order_name: parsed.orderName,
      amount: parsed.amount,
      idempotency_key: null,
      created_at: createdAt,
    };

    return c.json(
      {
        ok: true,
        replayed: false,
        payment,
      },
      201,
    );
  });

  router.post('/pay/idempotent', async (c) => {
    const rawKey = c.req.header('Idempotency-Key');
    const key = typeof rawKey === 'string' ? rawKey.trim() : '';
    if (key.length === 0) {
      return c.json({ ok: false, error: 'Idempotency-Key 헤더가 필요합니다.' }, 400);
    }

    // Fast path: check persisted idempotency table first
    const storedBefore = findStoredResponse(key);
    if (storedBefore !== null) {
      c.header('X-Idempotency-Replayed', 'true');
      return c.json({ ...storedBefore, replayed: true }, 200);
    }

    // Fast path: coalesce with active in-flight execution
    const activeBefore = inFlight.get(key);
    if (activeBefore !== undefined) {
      const result = await activeBefore;
      c.header('X-Idempotency-Replayed', 'true');
      return c.json({ ...result.body, replayed: true }, 200);
    }

    const parsed = await parsePaymentInput(c.req.raw);
    if (!parsed.ok) {
      return c.json({ ok: false, error: parsed.error }, 400);
    }

    // Re-check after awaiting body parse so simultaneous requests coalesce cleanly
    const storedAfter = findStoredResponse(key);
    if (storedAfter !== null) {
      c.header('X-Idempotency-Replayed', 'true');
      return c.json({ ...storedAfter, replayed: true }, 200);
    }

    const activeAfter = inFlight.get(key);
    if (activeAfter !== undefined) {
      const result = await activeAfter;
      c.header('X-Idempotency-Replayed', 'true');
      return c.json({ ...result.body, replayed: true }, 200);
    }

    const execution: Promise<InFlightResult> = (async () => {
      await sleep(SIMULATED_PG_DELAY_MS);
      const createdAt = new Date().toISOString();

      db.raw.exec('BEGIN IMMEDIATE');
      try {
        const insertPay = db.raw
          .prepare(
            'INSERT INTO stage5_payments (order_name, amount, idempotency_key, created_at) VALUES (?, ?, ?, ?)',
          )
          .run(parsed.orderName, parsed.amount, key, createdAt);

        const payment: Stage5Payment = {
          id: Number(insertPay.lastInsertRowid),
          order_name: parsed.orderName,
          amount: parsed.amount,
          idempotency_key: key,
          created_at: createdAt,
        };

        const body: Record<string, unknown> = {
          ok: true,
          replayed: false,
          payment,
        };

        db.raw
          .prepare(
            'INSERT INTO stage5_idempotency_keys (key, status_code, response_json, created_at) VALUES (?, ?, ?, ?)',
          )
          .run(key, 201, JSON.stringify(body), createdAt);

        db.raw.exec('COMMIT');
        return { statusCode: 201, body };
      } catch (err) {
        try {
          db.raw.exec('ROLLBACK');
        } catch {
          // Ignore rollback failure when no transaction is active.
        }
        throw err;
      }
    })();

    inFlight.set(key, execution);
    try {
      const result = await execution;
      return c.json(result.body, 201);
    } finally {
      if (inFlight.get(key) === execution) {
        inFlight.delete(key);
      }
    }
  });

  return router;
}
