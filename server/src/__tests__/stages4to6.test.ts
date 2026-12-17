import { Hono } from 'hono';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createDatabase, type LabDatabase } from '../db/sqlite.js';
import {
  createStage4Router,
  type Stage4Account,
  type Stage4WithdrawLog,
} from '../stages/stage4-transaction.js';
import {
  createStage5Router,
  type Stage5Payment,
} from '../stages/stage5-idempotency.js';
import {
  createStage6Router,
  type CachePayload,
  type PubSubLogEntry,
} from '../stages/stage6-scale.js';

interface Stage4AccountResponse {
  ok: boolean;
  account: Stage4Account;
  logs: Stage4WithdrawLog[];
}

interface Stage4WithdrawResponse {
  ok: boolean;
  mode?: string;
  code?: string;
  error?: string;
  amount?: number;
  balanceBefore?: number;
  balanceAfter?: number;
  version?: number;
  balance?: number;
}

interface Stage5PaymentsResponse {
  ok: boolean;
  payments: Stage5Payment[];
  totalCharged: number;
  count: number;
}

interface Stage5PayResponse {
  ok: boolean;
  replayed?: boolean;
  error?: string;
  payment?: Stage5Payment;
}

interface Stage6CacheResponse {
  ok: boolean;
  source: 'cache' | 'db' | 'coalesced';
  dbHitCount: number;
  data: CachePayload;
}

interface Stage6CacheStatsResponse {
  ok: boolean;
  dbHitCount: number;
  cacheValid: boolean;
  ttlRemainingMs: number;
}

interface Stage6RateLimitResponse {
  ok: boolean;
  allowed: boolean;
  remainingTokens: number;
  retryAfterSec?: number;
  capacity: number;
}

interface Stage6PubSubResponse {
  ok: boolean;
  mode?: 'local' | 'pubsub';
  senderNode?: 'A' | 'B';
  nodeA: PubSubLogEntry[];
  nodeB: PubSubLogEntry[];
}

function buildTestApp(db: LabDatabase): Hono {
  const app = new Hono();
  app.route('/api/stage4', createStage4Router(db));
  app.route('/api/stage5', createStage5Router(db));
  app.route('/api/stage6', createStage6Router());
  return app;
}

describe('Stages 4–6 실동작 백엔드 통합 테스트', () => {
  let db: LabDatabase;
  let app: Hono;

  beforeEach(() => {
    db = createDatabase(':memory:');
    app = buildTestApp(db);
  });

  afterEach(() => {
    db.close();
  });

  describe('Stage 4: 트랜잭션 & 동시성 제어 (Lost Update vs Optimistic vs Atomic)', () => {
    it('초기 계좌(정규, 10,000원, v1) 조회 및 reset이 정상 동작한다', async () => {
      const res = await app.request('/api/stage4/account');
      expect(res.status).toBe(200);
      const body = (await res.json()) as Stage4AccountResponse;
      expect(body.ok).toBe(true);
      expect(body.account).toEqual({ id: 1, owner: '정규', balance: 10000, version: 1 });
      expect(body.logs).toEqual([]);

      const resetRes = await app.request('/api/stage4/reset', { method: 'POST' });
      expect(resetRes.status).toBe(200);
      const resetBody = (await resetRes.json()) as Stage4AccountResponse;
      expect(resetBody.account.balance).toBe(10000);
      expect(resetBody.account.version).toBe(1);
      expect(resetBody.logs).toEqual([]);
    });

    it('동시 10건 naive 출금(각 2,000원)은 실제 Lost Update를 일으켜 잔액이 0보다 크게 남는다', async () => {
      const requests = Array.from({ length: 10 }, () =>
        app.request('/api/stage4/withdraw/naive', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: 2000 }),
        }),
      );

      const responses = await Promise.all(requests);
      const successCount = responses.filter((r) => r.status === 200).length;
      // 10 * 2000 = 20000 requested against 10000 balance, yet naive allows > 5 through
      expect(successCount).toBeGreaterThan(5);

      const accountRes = await app.request('/api/stage4/account');
      const accountBody = (await accountRes.json()) as Stage4AccountResponse;
      // All concurrent readers saw stale 10000 and overwrote with 8000 -> Lost Update!
      expect(accountBody.account.balance).toBeGreaterThan(0);
      expect(accountBody.logs.length).toBe(10);
    });

    it('동시 10건 optimistic 출금은 단 1건만 성공하고 나머지 9건은 409 VERSION_CONFLICT로 방어한다', async () => {
      const requests = Array.from({ length: 10 }, () =>
        app.request('/api/stage4/withdraw/optimistic', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: 2000 }),
        }),
      );

      const responses = await Promise.all(requests);
      const bodies = (await Promise.all(responses.map((r) => r.json()))) as Stage4WithdrawResponse[];

      const succeeded = responses.filter((r) => r.status === 200);
      const conflicted = bodies.filter((b) => !b.ok && b.code === 'VERSION_CONFLICT');

      expect(succeeded).toHaveLength(1);
      expect(conflicted).toHaveLength(9);

      const accountRes = await app.request('/api/stage4/account');
      const accountBody = (await accountRes.json()) as Stage4AccountResponse;
      expect(accountBody.account.balance).toBe(8000);
      expect(accountBody.account.version).toBe(2);
    });

    it('동시 10건 atomic 출금(각 2,000원)은 정확히 5건만 성공하고 최종 잔액은 정확히 0원이 된다', async () => {
      const requests = Array.from({ length: 10 }, () =>
        app.request('/api/stage4/withdraw/atomic', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: 2000 }),
        }),
      );

      const responses = await Promise.all(requests);
      const bodies = (await Promise.all(responses.map((r) => r.json()))) as Stage4WithdrawResponse[];

      const succeeded = responses.filter((r) => r.status === 200);
      const rejected = responses.filter((r) => r.status === 409);
      const insufficientBodies = bodies.filter((b) => !b.ok && b.code === 'INSUFFICIENT_FUNDS');

      expect(succeeded).toHaveLength(5);
      expect(rejected).toHaveLength(5);
      expect(insufficientBodies).toHaveLength(5);

      const accountRes = await app.request('/api/stage4/account');
      const accountBody = (await accountRes.json()) as Stage4AccountResponse;
      expect(accountBody.account.balance).toBe(0);
      expect(accountBody.account.version).toBe(6);
    });
  });

  describe('Stage 5: 멱등성 키 (Idempotency-Key) & 중복 결제 방어', () => {
    it('naive 결제 3회 호출 시 3개의 결제 행(총 150,000원)이 중복 생성된다', async () => {
      const results = await Promise.all(
        Array.from({ length: 3 }, () =>
          app.request('/api/stage5/pay/naive', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderName: '환전 카드 충전', amount: 50000 }),
          }),
        ),
      );

      for (const res of results) {
        expect(res.status).toBe(201);
        const body = (await res.json()) as Stage5PayResponse;
        expect(body.ok).toBe(true);
        expect(body.replayed).toBe(false);
      }

      const listRes = await app.request('/api/stage5/payments');
      const listBody = (await listRes.json()) as Stage5PaymentsResponse;
      expect(listBody.count).toBe(3);
      expect(listBody.totalCharged).toBe(150000);
    });

    it('Idempotency-Key 헤더가 누락되면 400 Bad Request를 반환한다', async () => {
      const res = await app.request('/api/stage5/pay/idempotent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderName: '환전 카드 충전', amount: 50000 }),
      });
      expect(res.status).toBe(400);
      const body = (await res.json()) as Stage5PayResponse;
      expect(body.ok).toBe(false);
      expect(body.error).toContain('Idempotency-Key');
    });

    it('동일 Idempotency-Key로 동시 3회 + 순차 1회 결제해도 정확히 1건(50,000원)만 기록되고 중복은 replayed: true를 반환한다', async () => {
      const key = 'idem-order-2026-001';

      // 3 concurrent duplicate requests (tests in-flight coalescing)
      const concurrentResponses = await Promise.all(
        Array.from({ length: 3 }, () =>
          app.request('/api/stage5/pay/idempotent', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': key,
            },
            body: JSON.stringify({ orderName: '환전 카드 충전', amount: 50000 }),
          }),
        ),
      );

      const concurrentBodies = (await Promise.all(
        concurrentResponses.map((r) => r.json()),
      )) as Stage5PayResponse[];

      const createdCount = concurrentResponses.filter((r) => r.status === 201).length;
      const replayedConcurrent = concurrentResponses.filter((r) => r.status === 200);
      expect(createdCount).toBe(1);
      expect(replayedConcurrent).toHaveLength(2);

      for (const replayRes of replayedConcurrent) {
        expect(replayRes.headers.get('X-Idempotency-Replayed')).toBe('true');
      }

      const nonReplayedBodies = concurrentBodies.filter((b) => b.replayed === false);
      const replayedBodies = concurrentBodies.filter((b) => b.replayed === true);
      expect(nonReplayedBodies).toHaveLength(1);
      expect(replayedBodies).toHaveLength(2);

      const firstPaymentId = nonReplayedBodies[0]?.payment?.id;
      expect(firstPaymentId).toBeDefined();
      for (const b of replayedBodies) {
        expect(b.payment?.id).toBe(firstPaymentId);
      }

      // Sequential retry after DB persistence
      const sequentialRes = await app.request('/api/stage5/pay/idempotent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': key,
        },
        body: JSON.stringify({ orderName: '환전 카드 충전', amount: 50000 }),
      });
      expect(sequentialRes.status).toBe(200);
      expect(sequentialRes.headers.get('X-Idempotency-Replayed')).toBe('true');
      const sequentialBody = (await sequentialRes.json()) as Stage5PayResponse;
      expect(sequentialBody.replayed).toBe(true);
      expect(sequentialBody.payment?.id).toBe(firstPaymentId);

      // Verify DB has strictly 1 payment row totaling 50,000
      const listRes = await app.request('/api/stage5/payments');
      const listBody = (await listRes.json()) as Stage5PaymentsResponse;
      expect(listBody.count).toBe(1);
      expect(listBody.totalCharged).toBe(50000);

      // Reset clears payments & idempotency keys
      const resetRes = await app.request('/api/stage5/reset', { method: 'POST' });
      expect(resetRes.status).toBe(200);
      const resetBody = (await resetRes.json()) as Stage5PaymentsResponse;
      expect(resetBody.count).toBe(0);
      expect(resetBody.totalCharged).toBe(0);
    });
  });

  describe('Stage 6: 캐시 스탬피드(Singleflight) / 토큰 버킷 Rate Limiter / 멀티노드 Pub/Sub', () => {
    it('동시 10건 naive 캐시 미스는 DB를 10번 타격하지만, singleflight는 정확히 1번만 DB를 조회한다', async () => {
      // 1) Naive cache stampede
      await app.request('/api/stage6/cache/reset', { method: 'POST' });
      const naiveResponses = await Promise.all(
        Array.from({ length: 10 }, () => app.request('/api/stage6/cache/naive')),
      );
      const naiveBodies = (await Promise.all(
        naiveResponses.map((r) => r.json()),
      )) as Stage6CacheResponse[];

      expect(naiveBodies.every((b) => b.source === 'db')).toBe(true);

      const naiveStatsRes = await app.request('/api/stage6/cache/stats');
      const naiveStats = (await naiveStatsRes.json()) as Stage6CacheStatsResponse;
      expect(naiveStats.dbHitCount).toBe(10);
      expect(naiveStats.cacheValid).toBe(true);
      expect(naiveStats.ttlRemainingMs).toBeGreaterThan(0);

      // 2) Singleflight coalescing
      await app.request('/api/stage6/cache/reset', { method: 'POST' });
      const sfResponses = await Promise.all(
        Array.from({ length: 10 }, () => app.request('/api/stage6/cache/singleflight')),
      );
      const sfBodies = (await Promise.all(
        sfResponses.map((r) => r.json()),
      )) as Stage6CacheResponse[];

      const leaderCount = sfBodies.filter((b) => b.source === 'db').length;
      const coalescedCount = sfBodies.filter((b) => b.source === 'coalesced').length;
      expect(leaderCount).toBe(1);
      expect(coalescedCount).toBe(9);

      const sfStatsRes = await app.request('/api/stage6/cache/stats');
      const sfStats = (await sfStatsRes.json()) as Stage6CacheStatsResponse;
      expect(sfStats.dbHitCount).toBe(1);
      expect(sfStats.cacheValid).toBe(true);

      // Subsequent warm cache read hits cache without incrementing DB
      const cachedRes = await app.request('/api/stage6/cache/singleflight');
      const cachedBody = (await cachedRes.json()) as Stage6CacheResponse;
      expect(cachedBody.source).toBe('cache');
      expect(cachedBody.dbHitCount).toBe(1);
    });

    it('Token Bucket Rate Limiter는 5회 허용 후 6번째 요청에서 429와 Retry-After 헤더를 반환한다', async () => {
      await app.request('/api/stage6/ratelimit/reset', { method: 'POST' });

      for (let i = 0; i < 5; i += 1) {
        const res = await app.request('/api/stage6/ratelimit/request');
        expect(res.status).toBe(200);
        const body = (await res.json()) as Stage6RateLimitResponse;
        expect(body.ok).toBe(true);
        expect(body.allowed).toBe(true);
        expect(body.capacity).toBe(5);
      }

      const blockedRes = await app.request('/api/stage6/ratelimit/request');
      expect(blockedRes.status).toBe(429);
      const retryAfterHeader = blockedRes.headers.get('Retry-After');
      expect(retryAfterHeader).not.toBeNull();
      expect(Number(retryAfterHeader)).toBeGreaterThanOrEqual(1);

      const blockedBody = (await blockedRes.json()) as Stage6RateLimitResponse;
      expect(blockedBody.ok).toBe(false);
      expect(blockedBody.allowed).toBe(false);
      expect(blockedBody.remainingTokens).toBe(0);
      expect(blockedBody.retryAfterSec).toBeGreaterThanOrEqual(1);

      // Reset restores capacity to 5
      const resetRes = await app.request('/api/stage6/ratelimit/reset', { method: 'POST' });
      expect(resetRes.status).toBe(200);
      const afterResetRes = await app.request('/api/stage6/ratelimit/request');
      expect(afterResetRes.status).toBe(200);
    });

    it('Multi-Node Pub/Sub: local 모드는 Node B에 누락되지만, pubsub 모드는 양쪽 노드에 모두 전달된다', async () => {
      await app.request('/api/stage6/pubsub/reset', { method: 'POST' });

      // Local mode from Node A -> Node B misses it
      const localRes = await app.request('/api/stage6/pubsub/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderNode: 'A',
          mode: 'local',
          message: '로컬 메모리 브로드캐스트',
        }),
      });
      expect(localRes.status).toBe(200);
      const localBody = (await localRes.json()) as Stage6PubSubResponse;
      expect(localBody.nodeA).toHaveLength(1);
      expect(localBody.nodeB).toHaveLength(0);

      // Pub/Sub mode from Node A -> Both Node A and Node B receive via EventEmitter broker
      const pubsubRes = await app.request('/api/stage6/pubsub/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderNode: 'A',
          mode: 'pubsub',
          message: '브로커 기반 멀티노드 전파',
        }),
      });
      expect(pubsubRes.status).toBe(200);
      const pubsubBody = (await pubsubRes.json()) as Stage6PubSubResponse;
      expect(pubsubBody.nodeA).toHaveLength(2);
      expect(pubsubBody.nodeB).toHaveLength(1);
      expect(pubsubBody.nodeB[0]?.message).toBe('브로커 기반 멀티노드 전파');

      // State endpoint matches current logs
      const stateRes = await app.request('/api/stage6/pubsub/state');
      expect(stateRes.status).toBe(200);
      const stateBody = (await stateRes.json()) as Stage6PubSubResponse;
      expect(stateBody.nodeA).toHaveLength(2);
      expect(stateBody.nodeB).toHaveLength(1);

      // Reset clears both nodes
      const resetRes = await app.request('/api/stage6/pubsub/reset', { method: 'POST' });
      expect(resetRes.status).toBe(200);
      const resetBody = (await resetRes.json()) as Stage6PubSubResponse;
      expect(resetBody.nodeA).toEqual([]);
      expect(resetBody.nodeB).toEqual([]);
    });
  });
});
