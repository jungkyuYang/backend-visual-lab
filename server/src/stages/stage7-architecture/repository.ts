import type { DatabaseSync } from 'node:sqlite';

import type { CouponRecord, CouponRepository, CreateCouponInput } from './types.js';

function mapRow(raw: Record<string, unknown>): CouponRecord {
  return {
    id: Number(raw.id),
    code: String(raw.code),
    userId: String(raw.user_id),
    discountPercent: Number(raw.discount_percent),
    minOrderAmount: Number(raw.min_order_amount),
    storage: 'sqlite',
    createdAt: String(raw.created_at),
  };
}

/**
 * 구현체 1: 실제 SQLite 파일에 영구 저장하는 Repository
 */
export class SqliteCouponRepository implements CouponRepository {
  readonly driver = 'sqlite' as const;
  readonly storageLabel = 'SQLite 파일 DB (server/data/lab.db)';
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
    this.#db.exec(`
      CREATE TABLE IF NOT EXISTS stage7_coupons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL UNIQUE,
        user_id TEXT NOT NULL,
        discount_percent INTEGER NOT NULL,
        min_order_amount INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  findByCode(code: string): CouponRecord | null {
    const raw = this.#db
      .prepare(
        'SELECT id, code, user_id, discount_percent, min_order_amount, created_at FROM stage7_coupons WHERE code = ?',
      )
      .get(code) as Record<string, unknown> | undefined;
    return raw ? mapRow(raw) : null;
  }

  listAll(): CouponRecord[] {
    const rows = this.#db
      .prepare(
        'SELECT id, code, user_id, discount_percent, min_order_amount, created_at FROM stage7_coupons ORDER BY id DESC',
      )
      .all() as Array<Record<string, unknown>>;
    return rows.map(mapRow);
  }

  save(input: CreateCouponInput): CouponRecord {
    const createdAt = new Date().toISOString();
    const res = this.#db
      .prepare(
        'INSERT INTO stage7_coupons (code, user_id, discount_percent, min_order_amount, created_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(input.code, input.userId, input.discountPercent, input.minOrderAmount, createdAt);
    return {
      id: Number(res.lastInsertRowid),
      code: input.code,
      userId: input.userId,
      discountPercent: input.discountPercent,
      minOrderAmount: input.minOrderAmount,
      storage: 'sqlite',
      createdAt,
    };
  }

  clear(): void {
    this.#db.exec('DELETE FROM stage7_coupons');
  }
}

/**
 * 구현체 2: 테스트/실험용 초고속 In-Memory Repository (Service 코드를 1줄도 수정하지 않고 교체 가능!)
 */
export class InMemoryCouponRepository implements CouponRepository {
  readonly driver = 'memory' as const;
  readonly storageLabel = 'In-Memory Map (테스트/스왑용 메모리 저장소)';
  #seq = 1;
  readonly #store = new Map<string, CouponRecord>();

  findByCode(code: string): CouponRecord | null {
    return this.#store.get(code) ?? null;
  }

  listAll(): CouponRecord[] {
    return Array.from(this.#store.values()).reverse();
  }

  save(input: CreateCouponInput): CouponRecord {
    const record: CouponRecord = {
      id: this.#seq++,
      code: input.code,
      userId: input.userId,
      discountPercent: input.discountPercent,
      minOrderAmount: input.minOrderAmount,
      storage: 'memory',
      createdAt: new Date().toISOString(),
    };
    this.#store.set(record.code, record);
    return record;
  }

  clear(): void {
    this.#store.clear();
    this.#seq = 1;
  }
}
