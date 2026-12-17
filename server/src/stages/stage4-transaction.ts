import { Hono } from 'hono';

import type { LabDatabase } from '../db/sqlite.js';

export interface Stage4Account {
  id: number;
  owner: string;
  balance: number;
  version: number;
}

export interface Stage4WithdrawLog {
  id: number;
  mode: string;
  amount: number;
  balance_before: number;
  balance_after: number;
  status: string;
  created_at: string;
}

const DEFAULT_ACCOUNT: Readonly<Stage4Account> = {
  id: 1,
  owner: '정규',
  balance: 10000,
  version: 1,
};

const DEFAULT_WITHDRAW_AMOUNT = 2000;
const SIMULATED_LATENCY_MS = 35;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function toAccount(row: Record<string, unknown>): Stage4Account {
  return {
    id: Number(row.id),
    owner: String(row.owner),
    balance: Number(row.balance),
    version: Number(row.version),
  };
}

function toWithdrawLog(row: Record<string, unknown>): Stage4WithdrawLog {
  return {
    id: Number(row.id),
    mode: String(row.mode),
    amount: Number(row.amount),
    balance_before: Number(row.balance_before),
    balance_after: Number(row.balance_after),
    status: String(row.status),
    created_at: String(row.created_at),
  };
}

type ParsedAmount = { ok: true; amount: number } | { ok: false; error: string };

async function parseAmount(req: Request): Promise<ParsedAmount> {
  const text = await req.text();
  if (text.trim().length === 0) {
    return { ok: true, amount: DEFAULT_WITHDRAW_AMOUNT };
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
  if (record.amount === undefined) {
    return { ok: true, amount: DEFAULT_WITHDRAW_AMOUNT };
  }

  if (
    typeof record.amount !== 'number' ||
    !Number.isInteger(record.amount) ||
    record.amount <= 0
  ) {
    return { ok: false, error: '출금 금액(amount)은 1 이상의 정수여야 합니다.' };
  }

  return { ok: true, amount: record.amount };
}

export function createStage4Router(db: LabDatabase): Hono {
  const router = new Hono();

  db.raw.exec(`
    CREATE TABLE IF NOT EXISTS stage4_accounts (
      id INTEGER PRIMARY KEY,
      owner TEXT NOT NULL,
      balance INTEGER NOT NULL,
      version INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stage4_withdraw_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mode TEXT NOT NULL,
      amount INTEGER NOT NULL,
      balance_before INTEGER NOT NULL,
      balance_after INTEGER NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const ensureDefaultAccount = (): void => {
    db.raw
      .prepare(
        'INSERT OR IGNORE INTO stage4_accounts (id, owner, balance, version) VALUES (?, ?, ?, ?)',
      )
      .run(
        DEFAULT_ACCOUNT.id,
        DEFAULT_ACCOUNT.owner,
        DEFAULT_ACCOUNT.balance,
        DEFAULT_ACCOUNT.version,
      );
  };

  ensureDefaultAccount();

  const readAccount = (): Stage4Account => {
    ensureDefaultAccount();
    const row = db.raw
      .prepare('SELECT id, owner, balance, version FROM stage4_accounts WHERE id = 1')
      .get() as Record<string, unknown> | undefined;

    if (!row) {
      throw new Error('stage4_accounts id=1 row not found');
    }
    return toAccount(row);
  };

  const readLogs = (): Stage4WithdrawLog[] => {
    const rows = db.raw
      .prepare(
        'SELECT id, mode, amount, balance_before, balance_after, status, created_at FROM stage4_withdraw_logs ORDER BY id DESC',
      )
      .all() as Array<Record<string, unknown>>;
    return rows.map(toWithdrawLog);
  };

  const appendLog = (
    mode: string,
    amount: number,
    balanceBefore: number,
    balanceAfter: number,
    status: string,
  ): void => {
    db.raw
      .prepare(
        'INSERT INTO stage4_withdraw_logs (mode, amount, balance_before, balance_after, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(mode, amount, balanceBefore, balanceAfter, status, new Date().toISOString());
  };

  router.get('/account', (c) => {
    const account = readAccount();
    const logs = readLogs();
    return c.json({ ok: true, account, logs }, 200);
  });

  router.post('/reset', (c) => {
    db.raw.exec('BEGIN IMMEDIATE');
    try {
      db.raw
        .prepare(
          'INSERT OR REPLACE INTO stage4_accounts (id, owner, balance, version) VALUES (?, ?, ?, ?)',
        )
        .run(
          DEFAULT_ACCOUNT.id,
          DEFAULT_ACCOUNT.owner,
          DEFAULT_ACCOUNT.balance,
          DEFAULT_ACCOUNT.version,
        );
      db.raw.exec('DELETE FROM stage4_withdraw_logs');
      db.raw.exec("DELETE FROM sqlite_sequence WHERE name = 'stage4_withdraw_logs'");
      db.raw.exec('COMMIT');
    } catch (err) {
      try {
        db.raw.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure when no transaction is active.
      }
      throw err;
    }

    return c.json(
      {
        ok: true,
        account: { ...DEFAULT_ACCOUNT },
        logs: [],
      },
      200,
    );
  });

  router.post('/withdraw/naive', async (c) => {
    const parsed = await parseAmount(c.req.raw);
    if (!parsed.ok) {
      return c.json({ ok: false, error: parsed.error }, 400);
    }
    const { amount } = parsed;

    // 1. Read current balance without any lock
    const account = readAccount();
    if (account.balance < amount) {
      appendLog('naive', amount, account.balance, account.balance, 'INSUFFICIENT_FUNDS');
      return c.json({ ok: false, error: '잔액 부족', balance: account.balance }, 409);
    }

    // 2. Yield to simulate real PG/network I/O between SELECT and UPDATE
    await sleep(SIMULATED_LATENCY_MS);

    // 3. Compute in JS from stale snapshot and blindly overwrite (real Lost Update)
    const newBalance = account.balance - amount;
    db.raw.prepare('UPDATE stage4_accounts SET balance = ? WHERE id = 1').run(newBalance);
    appendLog('naive', amount, account.balance, newBalance, 'SUCCESS');

    return c.json(
      {
        ok: true,
        mode: 'naive',
        amount,
        balanceBefore: account.balance,
        balanceAfter: newBalance,
      },
      200,
    );
  });

  router.post('/withdraw/optimistic', async (c) => {
    const parsed = await parseAmount(c.req.raw);
    if (!parsed.ok) {
      return c.json({ ok: false, error: parsed.error }, 400);
    }
    const { amount } = parsed;

    // 1. Read balance + version snapshot
    const account = readAccount();
    if (account.balance < amount) {
      appendLog('optimistic', amount, account.balance, account.balance, 'INSUFFICIENT_FUNDS');
      return c.json(
        { ok: false, code: 'INSUFFICIENT_FUNDS', error: '잔액 부족', balance: account.balance },
        409,
      );
    }

    // 2. Yield to simulate real work before conditional write
    await sleep(SIMULATED_LATENCY_MS);

    // 3. Atomic CAS update guarded by version & balance
    const updateResult = db.raw
      .prepare(
        'UPDATE stage4_accounts SET balance = balance - ?, version = version + 1 WHERE id = 1 AND version = ? AND balance >= ?',
      )
      .run(amount, account.version, amount);

    if (Number(updateResult.changes) === 0) {
      appendLog('optimistic', amount, account.balance, account.balance, 'CONFLICT');
      return c.json(
        {
          ok: false,
          code: 'VERSION_CONFLICT',
          error: '다른 요청이 먼저 잔액을 수정해 충돌했습니다 (낙관적 락 방어)',
        },
        409,
      );
    }

    const balanceAfter = account.balance - amount;
    const nextVersion = account.version + 1;
    appendLog('optimistic', amount, account.balance, balanceAfter, 'SUCCESS');

    return c.json(
      {
        ok: true,
        mode: 'optimistic',
        amount,
        balanceBefore: account.balance,
        balanceAfter,
        version: nextVersion,
      },
      200,
    );
  });

  router.post('/withdraw/atomic', async (c) => {
    const parsed = await parseAmount(c.req.raw);
    if (!parsed.ok) {
      return c.json({ ok: false, error: parsed.error }, 400);
    }
    const { amount } = parsed;

    db.raw.exec('BEGIN IMMEDIATE');
    try {
      const before = readAccount();
      const updateResult = db.raw
        .prepare(
          'UPDATE stage4_accounts SET balance = balance - ?, version = version + 1 WHERE id = 1 AND balance >= ?',
        )
        .run(amount, amount);

      if (Number(updateResult.changes) === 0) {
        db.raw.exec('ROLLBACK');
        appendLog('atomic', amount, before.balance, before.balance, 'INSUFFICIENT_FUNDS');
        return c.json(
          {
            ok: false,
            code: 'INSUFFICIENT_FUNDS',
            error: '잔액 부족 (원자적 트랜잭션 방어)',
          },
          409,
        );
      }

      const after = readAccount();
      appendLog('atomic', amount, before.balance, after.balance, 'SUCCESS');
      db.raw.exec('COMMIT');

      return c.json(
        {
          ok: true,
          mode: 'atomic',
          amount,
          balanceBefore: before.balance,
          balanceAfter: after.balance,
          version: after.version,
        },
        200,
      );
    } catch (err) {
      try {
        db.raw.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure when no transaction is active.
      }
      throw err;
    }
  });

  return router;
}
