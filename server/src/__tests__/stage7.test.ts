import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../app.js';
import { createDatabase, type LabDatabase } from '../db/sqlite.js';
import { InMemoryCouponRepository } from '../stages/stage7-architecture/repository.js';
import { CouponService, DomainRuleError } from '../stages/stage7-architecture/service.js';

describe('Stage 7: 계층 분리(Middleware · Controller · Service · Repository) & DI 테스트', () => {
  describe('1. 순수 단위 테스트 (HTTP 서버도, SQLite DB도 없이 1ms 만에 비즈니스 로직 검증)', () => {
    it('InMemoryCouponRepository만 주입해 CouponService의 비즈니스 규칙을 독립 검증한다', () => {
      const repo = new InMemoryCouponRepository();
      const service = new CouponService(repo);

      const { coupon } = service.issueCoupon({
        code: 'welcome10',
        userId: '정규',
        discountPercent: 10,
        minOrderAmount: 10000,
      });

      expect(coupon.code).toBe('WELCOME10');
      expect(coupon.storage).toBe('memory');

      // 할인율 50% 초과 시 DomainRuleError (400)
      expect(() =>
        service.issueCoupon({
          code: 'HACK99',
          userId: '정규',
          discountPercent: 90,
          minOrderAmount: 10000,
        }),
      ).toThrowError(DomainRuleError);

      // 동일 코드 중복 발급 시 DomainRuleError (409)
      expect(() =>
        service.issueCoupon({
          code: 'WELCOME10',
          userId: '지민',
          discountPercent: 15,
          minOrderAmount: 10000,
        }),
      ).toThrowError(/이미 발급된 쿠폰/);
    });
  });

  describe('2. 통합 테스트 (동일한 Controller/Service가 SQLite와 InMemory 어댑터를 교체해도 동일 동작)', () => {
    let db: LabDatabase;
    let app: ReturnType<typeof createApp>;

    beforeEach(() => {
      db = createDatabase(':memory:');
      app = createApp(db);
    });

    afterEach(() => {
      db.close();
    });

    it('storage=sqlite 와 storage=memory 모두 동일한 API 계약과 4계층 트레이스를 반환한다', async () => {
      for (const storage of ['sqlite', 'memory'] as const) {
        const res = await app.request('/api/stage7/coupons/issue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: 'LAUNCH20',
            userId: '정규',
            discountPercent: 20,
            minOrderAmount: 15000,
            storage,
          }),
        });

        expect(res.status).toBe(201);
        expect(res.headers.get('X-Request-Id')).toMatch(/^arch_/);

        const body = (await res.json()) as {
          ok: boolean;
          storage: string;
          coupon: { code: string; storage: string };
          layerTrace: Array<{ layer: string; status: string }>;
        };
        expect(body.ok).toBe(true);
        expect(body.storage).toBe(storage);
        expect(body.coupon.code).toBe('LAUNCH20');
        expect(body.layerTrace.map((t) => t.layer)).toEqual([
          'middleware',
          'controller',
          'service',
          'repository',
        ]);
      }
    });

    it('비즈니스 규칙 위반(할인율 80%) 시 Service에서 차단하고 Repository는 skipped 처리된다', async () => {
      const res = await app.request('/api/stage7/coupons/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: 'BAD80',
          userId: '정규',
          discountPercent: 80,
          minOrderAmount: 10000,
          storage: 'sqlite',
        }),
      });

      expect(res.status).toBe(400);
      const body = (await res.json()) as {
        ok: boolean;
        code: string;
        layerTrace: Array<{ layer: string; status: string }>;
      };
      expect(body.ok).toBe(false);
      expect(body.code).toBe('INVALID_DISCOUNT_RANGE');
      expect(body.layerTrace.find((t) => t.layer === 'service')?.status).toBe('error');
      expect(body.layerTrace.find((t) => t.layer === 'repository')?.status).toBe('skipped');
    });
  });
});
