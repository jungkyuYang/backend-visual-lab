import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../app.js';
import { createDatabase, type LabDatabase } from '../db/sqlite.js';

interface ApiResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  trace: {
    statusCode: number;
    method: string;
    path: string;
    sqlLog: { sql: string; params: ReadonlyArray<string | number> } | null;
    tableSnapshot: Array<{ id: number; menu: string; quantity: number; customer: string }>;
  };
}

describe('Stage 0: HTTP → Server → SQLite 실동작 통합 테스트', () => {
  let db: LabDatabase;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    db = createDatabase(':memory:');
    app = createApp(db);
  });

  afterEach(() => {
    db.close();
  });

  it('GET /api/stage0/orders 는 초기 시드 2건과 실제 SELECT SQL 로그를 반환한다', async () => {
    const res = await app.request('/api/stage0/orders');
    expect(res.status).toBe(200);

    const body = (await res.json()) as ApiResponse<Array<{ id: number; menu: string }>>;
    expect(body.ok).toBe(true);
    expect(body.data).toHaveLength(2);
    expect(body.trace.statusCode).toBe(200);
    expect(body.trace.sqlLog?.sql).toContain('SELECT');
  });

  it('POST /api/stage0/orders 는 새 주문을 SQLite에 저장하고 201 Created를 반환한다', async () => {
    const res = await app.request('/api/stage0/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ menu: '말차 라떼', quantity: 3, customer: '정규' }),
    });
    expect(res.status).toBe(201);

    const body = (await res.json()) as ApiResponse<{ id: number; menu: string; quantity: number }>;
    expect(body.ok).toBe(true);
    expect(body.data?.menu).toBe('말차 라떼');
    expect(body.data?.quantity).toBe(3);
    expect(body.trace.sqlLog?.sql).toContain('INSERT INTO orders');
    expect(body.trace.tableSnapshot).toHaveLength(3);
  });

  it('잘못된 입력(빈 메뉴, 수량 0 이하)은 DB에 닿기 전에 400 Bad Request로 차단한다', async () => {
    const emptyMenuRes = await app.request('/api/stage0/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ menu: '   ', quantity: 1, customer: '정규' }),
    });
    expect(emptyMenuRes.status).toBe(400);
    const emptyBody = (await emptyMenuRes.json()) as ApiResponse;
    expect(emptyBody.trace.sqlLog).toBeNull();

    const invalidQtyRes = await app.request('/api/stage0/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ menu: '에스프레소', quantity: -5, customer: '정규' }),
    });
    expect(invalidQtyRes.status).toBe(400);
    const qtyBody = (await invalidQtyRes.json()) as ApiResponse;
    expect(qtyBody.trace.sqlLog).toBeNull();
  });

  it('존재하지 않는 주문 ID 조회/삭제 시 404 Not Found를 반환한다', async () => {
    const getRes = await app.request('/api/stage0/orders/9999');
    expect(getRes.status).toBe(404);

    const delRes = await app.request('/api/stage0/orders/9999', { method: 'DELETE' });
    expect(delRes.status).toBe(404);
  });

  it('DELETE /api/stage0/orders/:id 는 실제로 DB 행을 삭제하고 이후 재조회 시 404가 된다', async () => {
    const delRes = await app.request('/api/stage0/orders/1', { method: 'DELETE' });
    expect(delRes.status).toBe(200);

    const afterGet = await app.request('/api/stage0/orders/1');
    expect(afterGet.status).toBe(404);
  });

  it('SQL Injection 시도가 들어와도 Parameterized Query로 테이블이 보호된다', async () => {
    const injection = "김치찌개'); DROP TABLE orders; --";
    const res = await app.request('/api/stage0/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ menu: injection, quantity: 1, customer: '해커' }),
    });
    expect(res.status).toBe(201);

    const listRes = await app.request('/api/stage0/orders');
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as ApiResponse<Array<{ menu: string }>>;
    expect(listBody.data?.some((row) => row.menu === injection)).toBe(true);
  });
});
