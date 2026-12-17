import {
  boxesOverlap,
  evaluateUiQualitySnapshot,
  type ApiErrorResponse,
  type HealthResponse,
  type ScreenSnapshotInput,
} from '@backend-visual-lab/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../app.js';
import { loadServerConfig } from '../config/env.js';
import { createDatabase, type LabDatabase } from '../db/sqlite.js';
import { AppError } from '../http/errors.js';

function makeCleanSnapshot(overrides: Partial<ScreenSnapshotInput> = {}): ScreenSnapshotInput {
  return {
    viewName: 'Test View',
    innerWidth: 1360,
    scrollWidth: 1360,
    ariaCurrentValid: true,
    hasOfflineBanner: false,
    footerPrimaryCtaTexts: ['다음 (2/6): 요구사항·흐름도'],
    labels: [
      { selector: '.bp-stepper-title', text: '통신 5종 비교', scrollWidth: 88, clientWidth: 112 },
      { selector: '.bp-stepper-title', text: '인증·OAuth', scrollWidth: 74, clientWidth: 112 },
    ],
    svgNodeBoxes: [
      { id: 'Load Balancer', x: 184, y: 77, width: 128, height: 70 },
      { id: 'API Server', x: 368, y: 77, width: 128, height: 70 },
    ],
    svgEdgeLabelBoxes: [{ id: '분산', x: 318, y: 104, width: 44, height: 16 }],
    ...overrides,
  };
}

describe('UI/UX Structural Quality Gate Rules (Failure + Clean Cases)', () => {
  it('passes a clean screen snapshot with zero violations', () => {
    const violations = evaluateUiQualitySnapshot(makeCleanSnapshot());
    expect(violations).toEqual([]);
  });

  it('catches pill/tab text truncation (scrollWidth > clientWidth + 2)', () => {
    const violations = evaluateUiQualitySnapshot(
      makeCleanSnapshot({
        labels: [
          {
            selector: '.bp-stepper-title',
            text: 'REST·gRPC·SSE·WS',
            scrollWidth: 142,
            clientWidth: 96,
          },
        ],
      }),
    );
    expect(violations.map((v) => v.rule)).toContain('TEXT_TRUNCATION');
  });

  it('catches competing duplicate Primary CTAs in footer navigation zones', () => {
    const violations = evaluateUiQualitySnapshot(
      makeCleanSnapshot({
        footerPrimaryCtaTexts: ['다음 (2/6): 요구사항·흐름도', '다음 파트 — 2. 전체 흐름 지도'],
      }),
    );
    expect(violations.map((v) => v.rule)).toContain('COMPETING_PRIMARY_CTA');
  });

  it('catches SVG edge label colliding with an architecture node box', () => {
    expect(
      boxesOverlap(
        { id: 'HTTP', x: 220, y: 138, width: 56, height: 16 },
        { id: 'Load Balancer', x: 184, y: 77, width: 128, height: 70 },
      ),
    ).toBe(true);

    const violations = evaluateUiQualitySnapshot(
      makeCleanSnapshot({
        svgEdgeLabelBoxes: [{ id: 'HTTP', x: 220, y: 138, width: 56, height: 16 }],
      }),
    );
    expect(violations.map((v) => v.rule)).toContain('SVG_LABEL_NODE_COLLISION');
  });

  it('catches horizontal overflow, missing aria-current, and offline banners', () => {
    const violations = evaluateUiQualitySnapshot(
      makeCleanSnapshot({
        innerWidth: 390,
        scrollWidth: 425,
        ariaCurrentValid: false,
        hasOfflineBanner: true,
      }),
    );
    expect(violations.map((v) => v.rule)).toEqual(
      expect.arrayContaining(['HORIZONTAL_OVERFLOW', 'ARIA_CURRENT_MISSING', 'SERVER_OFFLINE']),
    );
  });
});

describe('Server Architecture: Config, Security Headers, Request-ID & Centralized Errors', () => {
  let db: LabDatabase;
  let app: ReturnType<typeof createApp>;

  beforeAll(() => {
    db = createDatabase(':memory:');
    app = createApp(db, { environment: 'test', logRequests: false });
    app.get('/api/test-domain-error', () => {
      throw new AppError(409, 'CONFLICT', '테스트 충돌 오류', { reason: 'duplicate' });
    });
  });

  afterAll(() => {
    db.close();
  });

  it('validates PORT env var and rejects invalid values', () => {
    expect(loadServerConfig({ PORT: '4500', NODE_ENV: 'production' }).port).toBe(4500);
    expect(() => loadServerConfig({ PORT: 'not-a-port' })).toThrow(/Invalid PORT/);
    expect(() => loadServerConfig({ PORT: '99999' })).toThrow(/Invalid PORT/);
  });

  it('attaches X-Request-Id and security headers on /api/health', async () => {
    const res = await app.request('/api/health', {
      headers: { 'x-request-id': 'req-trace-01' },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('x-request-id')).toBe('req-trace-01');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');

    const body = (await res.json()) as HealthResponse;
    expect(body.ok).toBe(true);
    expect(body.environment).toBe('test');
    expect(body.stages).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('returns structured JSON 404 NOT_FOUND with requestId for unknown API routes', async () => {
    const res = await app.request('/api/does-not-exist');
    expect(res.status).toBe(404);
    const body = (await res.json()) as ApiErrorResponse;
    expect(body.ok).toBe(false);
    expect(body.code).toBe('NOT_FOUND');
    expect(body.requestId).toBeTruthy();
    expect(body.message).toContain('/api/does-not-exist');
  });

  it('maps typed AppError cleanly without leaking stack traces', async () => {
    const res = await app.request('/api/test-domain-error');
    expect(res.status).toBe(409);
    const body = (await res.json()) as ApiErrorResponse;
    expect(body.ok).toBe(false);
    expect(body.code).toBe('CONFLICT');
    expect(body.details).toEqual({ reason: 'duplicate' });
    expect(body.requestId).toBeTruthy();
  });
});
