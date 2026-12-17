import type { CouponRecord, CouponRepository, CreateCouponInput } from './types.js';

export class DomainRuleError extends Error {
  readonly statusCode: 400 | 409;
  readonly code: string;

  constructor(code: string, message: string, statusCode: 400 | 409) {
    super(message);
    this.name = 'DomainRuleError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface IssueCouponResult {
  coupon: CouponRecord;
  serviceDurationMs: number;
  repoDurationMs: number;
}

/**
 * Service 계층 (순수 비즈니스 규칙 담당 — 주방 셰프)
 * - HTTP 요청/응답(Hono)을 전혀 모릅니다.
 * - SQLite SQL 문법도 전혀 모릅니다. 오직 주입받은 CouponRepository 인터페이스만 호출합니다.
 */
export class CouponService {
  readonly #repo: CouponRepository;

  constructor(repo: CouponRepository) {
    this.#repo = repo;
  }

  get storageDriver() {
    return this.#repo.driver;
  }

  get storageLabel() {
    return this.#repo.storageLabel;
  }

  listCoupons(): { coupons: CouponRecord[]; repoDurationMs: number } {
    const start = performance.now();
    const coupons = this.#repo.listAll();
    return {
      coupons,
      repoDurationMs: Number((performance.now() - start).toFixed(3)),
    };
  }

  issueCoupon(input: CreateCouponInput): IssueCouponResult {
    const serviceStart = performance.now();
    const normalizedCode = input.code.trim().toUpperCase();

    if (!/^[A-Z0-9_-]{3,24}$/.test(normalizedCode)) {
      throw new DomainRuleError(
        'INVALID_COUPON_CODE',
        '쿠폰 코드는 영문 대문자·숫자·하이픈 3~24자여야 합니다.',
        400,
      );
    }

    if (!Number.isInteger(input.discountPercent) || input.discountPercent < 5 || input.discountPercent > 50) {
      throw new DomainRuleError(
        'INVALID_DISCOUNT_RANGE',
        '할인율은 5% 이상 50% 이하의 정수만 허용됩니다. (비즈니스 규칙)',
        400,
      );
    }

    if (!Number.isInteger(input.minOrderAmount) || input.minOrderAmount < 5000) {
      throw new DomainRuleError(
        'MIN_ORDER_TOO_LOW',
        '최소 주문 금액은 5,000원 이상이어야 합니다. (손실 방지 규칙)',
        400,
      );
    }

    const repoStart = performance.now();
    const existing = this.#repo.findByCode(normalizedCode);
    if (existing) {
      throw new DomainRuleError(
        'DUPLICATE_COUPON_CODE',
        `이미 발급된 쿠폰 코드("${normalizedCode}")입니다.`,
        409,
      );
    }

    const coupon = this.#repo.save({
      code: normalizedCode,
      userId: input.userId.trim() || '정규',
      discountPercent: input.discountPercent,
      minOrderAmount: input.minOrderAmount,
    });
    const repoDurationMs = Number((performance.now() - repoStart).toFixed(3));
    const serviceDurationMs = Number((performance.now() - serviceStart).toFixed(3));

    return { coupon, serviceDurationMs, repoDurationMs };
  }

  reset(): void {
    this.#repo.clear();
  }
}
