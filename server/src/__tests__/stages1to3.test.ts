import { Hono } from 'hono';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createDatabase, type LabDatabase } from '../db/sqlite.js';
import { createStage1Router } from '../stages/stage1-event-loop.js';
import { createStage2Router } from '../stages/stage2-auth.js';
import { createStage3Router, type Stage3ProductRow } from '../stages/stage3-index.js';

interface PingResponse {
  ok: boolean;
  id: string;
  receivedAt: number;
  respondedAt: number;
  durationMs: number;
  message: string;
}

interface HeavySyncResponse {
  ok: boolean;
  mode: 'blocking';
  requestedMs: number;
  actualMs: number;
  message: string;
}

interface HeavyWorkerResponse {
  ok: boolean;
  mode: 'worker_thread';
  requestedMs: number;
  actualMs: number;
  threadId: number;
  message: string;
}

interface CorsCheckResponse {
  ok: boolean;
  origin: string;
  mode: 'strict' | 'open';
  allowed: boolean;
  headers: Record<string, string>;
  explanation: string;
}

interface LoginResponse {
  ok: boolean;
  accessToken: string;
  refreshToken: string;
  expiresInSec: number;
  decodedHeader: Record<string, unknown>;
  decodedPayload: Record<string, unknown>;
}

interface MeSuccessResponse {
  ok: true;
  user: string;
  exp: number;
  remainingSec: number;
}

interface AuthErrorResponse {
  ok: false;
  code: string;
  error: string;
}

interface RefreshSuccessResponse {
  ok: true;
  accessToken: string;
  refreshToken: string;
  rotatedFrom: string;
}

interface Stage3StatusResponse {
  ok: boolean;
  rowCount: number;
  seeded: boolean;
}

interface Stage3SeedResponse {
  ok: boolean;
  rowCount: number;
  durationMs: number;
}

interface Stage3SearchResponse {
  ok: boolean;
  indexed: boolean;
  sku: string;
  table: string;
  found: Stage3ProductRow | null;
  durationMs: number;
  avgDurationMs: number;
  explainPlan: string[];
  sql: string;
}

function buildTestApp(db: LabDatabase): Hono {
  const app = new Hono();
  app.route('/api/stage1', createStage1Router());
  app.route('/api/stage2', createStage2Router(db));
  app.route('/api/stage3', createStage3Router(db));
  return app;
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe('Stages 1–3 REAL Backend Integration Tests', () => {
  let db: LabDatabase;
  let app: Hono;

  beforeEach(() => {
    db = createDatabase(':memory:');
    app = buildTestApp(db);
  });

  afterEach(() => {
    db.close();
  });

  describe('Stage 1: Event Loop Blocking vs Worker Thread & CORS', () => {
    it('GET /api/stage1/ping returns live event loop timing info', async () => {
      const res = await app.request('/api/stage1/ping');
      expect(res.status).toBe(200);

      const body = (await res.json()) as PingResponse;
      expect(body.ok).toBe(true);
      expect(body.id).toMatch(/^ping_/);
      expect(body.respondedAt).toBeGreaterThanOrEqual(body.receivedAt);
      expect(body.durationMs).toBeGreaterThanOrEqual(0);
      expect(body.message.length).toBeGreaterThan(0);
    });

    it('POST /api/stage1/heavy-sync genuinely blocks the main Event Loop', async () => {
      let timerFiredAt = 0;
      const started = performance.now();

      const timerPromise = new Promise<void>((resolve) => {
        setTimeout(() => {
          timerFiredAt = performance.now() - started;
          resolve();
        }, 20);
      });

      const res = await app.request('/api/stage1/heavy-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ durationMs: 180 }),
      });

      await timerPromise;
      expect(res.status).toBe(200);

      const body = (await res.json()) as HeavySyncResponse;
      expect(body.ok).toBe(true);
      expect(body.mode).toBe('blocking');
      expect(body.requestedMs).toBe(180);
      expect(body.actualMs).toBeGreaterThanOrEqual(165);
      // Because the main thread was blocked for ~180ms, the 20ms timer could not fire on time
      expect(timerFiredAt).toBeGreaterThanOrEqual(150);
    });

    it('POST /api/stage1/heavy-worker offloads CPU work so /ping stays responsive', async () => {
      const workerReqPromise = app.request('/api/stage1/heavy-worker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ durationMs: 260 }),
      });

      // Give worker a brief moment to start spinning, then ping the main thread
      await sleep(30);
      const pingStart = performance.now();
      const pingRes = await app.request('/api/stage1/ping');
      const pingElapsedMs = performance.now() - pingStart;

      expect(pingRes.status).toBe(200);
      expect(pingElapsedMs).toBeLessThan(120);

      const workerRes = await workerReqPromise;
      expect(workerRes.status).toBe(200);

      const workerBody = (await workerRes.json()) as HeavyWorkerResponse;
      expect(workerBody.ok).toBe(true);
      expect(workerBody.mode).toBe('worker_thread');
      expect(workerBody.requestedMs).toBe(260);
      expect(workerBody.actualMs).toBeGreaterThanOrEqual(240);
      expect(workerBody.threadId).toBeGreaterThan(0);
    });

    it('GET /api/stage1/cors-check enforces strict allowlist vs open wildcard mode', async () => {
      const allowedRes = await app.request(
        '/api/stage1/cors-check?origin=http://localhost:5173&mode=strict',
      );
      expect(allowedRes.status).toBe(200);
      const allowedBody = (await allowedRes.json()) as CorsCheckResponse;
      expect(allowedBody.allowed).toBe(true);
      expect(allowedBody.mode).toBe('strict');
      expect(allowedBody.headers['Access-Control-Allow-Origin']).toBe('http://localhost:5173');

      const prodRes = await app.request(
        '/api/stage1/cors-check?origin=https://jungkyu-dev-pro.vercel.app&mode=strict',
      );
      const prodBody = (await prodRes.json()) as CorsCheckResponse;
      expect(prodBody.allowed).toBe(true);
      expect(prodBody.headers['Access-Control-Allow-Origin']).toBe(
        'https://jungkyu-dev-pro.vercel.app',
      );

      const blockedRes = await app.request(
        '/api/stage1/cors-check?origin=https://evil-site.example&mode=strict',
      );
      const blockedBody = (await blockedRes.json()) as CorsCheckResponse;
      expect(blockedBody.allowed).toBe(false);
      expect(blockedBody.headers['Access-Control-Allow-Origin']).toBeUndefined();

      const openRes = await app.request(
        '/api/stage1/cors-check?origin=https://evil-site.example&mode=open',
      );
      const openBody = (await openRes.json()) as CorsCheckResponse;
      expect(openBody.allowed).toBe(true);
      expect(openBody.mode).toBe('open');
      expect(openBody.headers['Access-Control-Allow-Origin']).toBe('*');
    });
  });

  describe('Stage 2: Real HMAC-SHA256 JWT & Refresh Token Rotation', () => {
    it('POST /login issues signed JWT and /me verifies valid, missing, tampered, and expired tokens', async () => {
      // Missing token
      const missingRes = await app.request('/api/stage2/me');
      expect(missingRes.status).toBe(401);
      const missingBody = (await missingRes.json()) as AuthErrorResponse;
      expect(missingBody.ok).toBe(false);
      expect(missingBody.code).toBe('MISSING_TOKEN');

      // Login
      const loginRes = await app.request('/api/stage2/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: '정규', accessTtlSec: 5 }),
      });
      expect(loginRes.status).toBe(200);
      const loginBody = (await loginRes.json()) as LoginResponse;
      expect(loginBody.ok).toBe(true);
      expect(loginBody.accessToken.split('.')).toHaveLength(3);
      expect(loginBody.refreshToken.startsWith('rt_')).toBe(true);
      expect(loginBody.expiresInSec).toBe(5);
      expect(loginBody.decodedHeader.alg).toBe('HS256');
      expect(loginBody.decodedPayload.sub).toBe('정규');

      // Valid /me
      const meRes = await app.request('/api/stage2/me', {
        headers: { Authorization: `Bearer ${loginBody.accessToken}` },
      });
      expect(meRes.status).toBe(200);
      const meBody = (await meRes.json()) as MeSuccessResponse;
      expect(meBody.ok).toBe(true);
      expect(meBody.user).toBe('정규');
      expect(meBody.remainingSec).toBeGreaterThan(0);

      // Tampered payload
      const segments = loginBody.accessToken.split('.');
      const headerPart = segments[0] ?? '';
      const sigPart = segments[2] ?? '';
      const forgedPayload = Buffer.from(
        JSON.stringify({ ...loginBody.decodedPayload, sub: 'admin' }),
        'utf8',
      ).toString('base64url');
      const tamperedToken = `${headerPart}.${forgedPayload}.${sigPart}`;

      const tamperRes = await app.request('/api/stage2/me', {
        headers: { Authorization: `Bearer ${tamperedToken}` },
      });
      expect(tamperRes.status).toBe(401);
      const tamperBody = (await tamperRes.json()) as AuthErrorResponse;
      expect(tamperBody.ok).toBe(false);
      expect(tamperBody.code).toBe('INVALID_SIGNATURE');

      // Short TTL token -> expiry
      const shortLoginRes = await app.request('/api/stage2/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: '만료테스트', accessTtlSec: 0.2 }),
      });
      const shortLoginBody = (await shortLoginRes.json()) as LoginResponse;

      await sleep(260);

      const expiredRes = await app.request('/api/stage2/me', {
        headers: { Authorization: `Bearer ${shortLoginBody.accessToken}` },
      });
      expect(expiredRes.status).toBe(401);
      const expiredBody = (await expiredRes.json()) as AuthErrorResponse;
      expect(expiredBody.ok).toBe(false);
      expect(expiredBody.code).toBe('TOKEN_EXPIRED');
    });

    it('POST /refresh rotates tokens atomically, detects reuse (including concurrent race), and /reset clears DB', async () => {
      // Invalid refresh token
      const invalidRes = await app.request('/api/stage2/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: 'rt_does_not_exist' }),
      });
      expect(invalidRes.status).toBe(401);
      const invalidBody = (await invalidRes.json()) as AuthErrorResponse;
      expect(invalidBody.code).toBe('INVALID_REFRESH_TOKEN');

      // Login -> rotate once -> reuse old token
      const loginRes = await app.request('/api/stage2/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: '지민', accessTtlSec: 5 }),
      });
      const loginBody = (await loginRes.json()) as LoginResponse;

      const rotateRes = await app.request('/api/stage2/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: loginBody.refreshToken }),
      });
      expect(rotateRes.status).toBe(200);
      const rotateBody = (await rotateRes.json()) as RefreshSuccessResponse;
      expect(rotateBody.ok).toBe(true);
      expect(rotateBody.rotatedFrom).toBe(loginBody.refreshToken);
      expect(rotateBody.refreshToken).not.toBe(loginBody.refreshToken);

      // Verify rotated access token works on /me
      const meAfterRotate = await app.request('/api/stage2/me', {
        headers: { Authorization: `Bearer ${rotateBody.accessToken}` },
      });
      expect(meAfterRotate.status).toBe(200);
      const meAfterRotateBody = (await meAfterRotate.json()) as MeSuccessResponse;
      expect(meAfterRotateBody.user).toBe('지민');

      // Reusing old revoked token triggers TOKEN_REUSE_DETECTED
      const reuseRes = await app.request('/api/stage2/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: loginBody.refreshToken }),
      });
      expect(reuseRes.status).toBe(401);
      const reuseBody = (await reuseRes.json()) as AuthErrorResponse;
      expect(reuseBody.code).toBe('TOKEN_REUSE_DETECTED');

      // Concurrent refresh race with the active rotated token -> 1 wins (200), 1 gets TOKEN_REUSE_DETECTED (401)
      const [raceA, raceB] = await Promise.all([
        app.request('/api/stage2/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: rotateBody.refreshToken }),
        }),
        app.request('/api/stage2/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: rotateBody.refreshToken }),
        }),
      ]);

      const statuses = [raceA.status, raceB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 401]);

      const winnerRes = raceA.status === 200 ? raceA : raceB;
      const loserRes = raceA.status === 401 ? raceA : raceB;
      const winnerBody = (await winnerRes.json()) as RefreshSuccessResponse;
      const loserBody = (await loserRes.json()) as AuthErrorResponse;
      expect(winnerBody.ok).toBe(true);
      expect(loserBody.code).toBe('TOKEN_REUSE_DETECTED');

      // Reset clears all tokens
      const resetRes = await app.request('/api/stage2/reset', { method: 'POST' });
      expect(resetRes.status).toBe(200);

      const afterResetRes = await app.request('/api/stage2/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: winnerBody.refreshToken }),
      });
      expect(afterResetRes.status).toBe(401);
      const afterResetBody = (await afterResetRes.json()) as AuthErrorResponse;
      expect(afterResetBody.code).toBe('INVALID_REFRESH_TOKEN');
    });
  });

  describe('Stage 3: SQLite Full Table Scan vs B-Tree Index Search', () => {
    it('seeds 10,000 rows and proves EXPLAIN QUERY PLAN SCAN vs SEARCH USING INDEX', async () => {
      const initialStatusRes = await app.request('/api/stage3/status');
      expect(initialStatusRes.status).toBe(200);
      const initialStatus = (await initialStatusRes.json()) as Stage3StatusResponse;
      expect(initialStatus).toEqual({ ok: true, rowCount: 0, seeded: false });

      const seedRes = await app.request('/api/stage3/seed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count: 10000 }),
      });
      expect(seedRes.status).toBe(200);
      const seedBody = (await seedRes.json()) as Stage3SeedResponse;
      expect(seedBody.ok).toBe(true);
      expect(seedBody.rowCount).toBe(10000);
      expect(seedBody.durationMs).toBeGreaterThanOrEqual(0);

      const afterStatusRes = await app.request('/api/stage3/status');
      const afterStatus = (await afterStatusRes.json()) as Stage3StatusResponse;
      expect(afterStatus).toEqual({ ok: true, rowCount: 10000, seeded: true });

      // Full Table Scan (no index)
      const scanRes = await app.request('/api/stage3/search?sku=SKU-009999&indexed=false');
      expect(scanRes.status).toBe(200);
      const scanBody = (await scanRes.json()) as Stage3SearchResponse;
      expect(scanBody.ok).toBe(true);
      expect(scanBody.indexed).toBe(false);
      expect(scanBody.table).toBe('stage3_products_no_idx');
      expect(scanBody.found?.id).toBe(9999);
      expect(scanBody.found?.sku).toBe('SKU-009999');
      expect(scanBody.explainPlan.join(' ')).toContain('SCAN stage3_products_no_idx');
      expect(scanBody.sql).toContain('stage3_products_no_idx');

      // B-Tree Index Search
      const indexRes = await app.request('/api/stage3/search?sku=SKU-009999&indexed=true');
      expect(indexRes.status).toBe(200);
      const indexBody = (await indexRes.json()) as Stage3SearchResponse;
      expect(indexBody.ok).toBe(true);
      expect(indexBody.indexed).toBe(true);
      expect(indexBody.table).toBe('stage3_products_with_idx');
      expect(indexBody.found).toEqual(scanBody.found);
      expect(indexBody.explainPlan.join(' ')).toContain(
        'SEARCH stage3_products_with_idx USING INDEX idx_stage3_sku',
      );
      expect(indexBody.avgDurationMs).toBeLessThan(scanBody.avgDurationMs);

      // Non-existent SKU returns found: null
      const missRes = await app.request('/api/stage3/search?sku=SKU-999999&indexed=true');
      expect(missRes.status).toBe(200);
      const missBody = (await missRes.json()) as Stage3SearchResponse;
      expect(missBody.ok).toBe(true);
      expect(missBody.found).toBeNull();
    });
  });
});
