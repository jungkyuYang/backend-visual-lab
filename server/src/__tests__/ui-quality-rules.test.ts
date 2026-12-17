import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../app.js';
import { createDatabase, type LabDatabase } from '../db/sqlite.js';
import {
  boxesOverlap,
  evaluateUiQualitySnapshot,
  type ScreenSnapshotInput,
} from '../quality/ui-quality-rules.js';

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
          { selector: '.bp-stepper-title', text: 'REST·gRPC·SSE·WS', scrollWidth: 142, clientWidth: 96 },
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

describe('Centralized Server Error & 404 Handling', () => {
  let db: LabDatabase;
  let app: ReturnType<typeof createApp>;

  beforeAll(() => {
    db = createDatabase(':memory:');
    app = createApp(db);
  });

  afterAll(() => {
    db.close();
  });

  it('returns structured JSON 404 NOT_FOUND for unknown API routes', async () => {
    const res = await app.request('/api/does-not-exist');
    expect(res.status).toBe(404);
    const body = (await res.json()) as { ok: boolean; code: string; message: string };
    expect(body.ok).toBe(false);
    expect(body.code).toBe('NOT_FOUND');
    expect(body.message).toContain('/api/does-not-exist');
  });
});
