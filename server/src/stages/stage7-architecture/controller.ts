import { Hono } from 'hono';

import { requestMetaMiddleware, type RequestMetaVariables } from './middleware.js';
import { DomainRuleError, type CouponService } from './service.js';
import type { LayerTraceEntry, StorageDriver } from './types.js';

function resolveDriver(raw: unknown): StorageDriver {
  return raw === 'memory' ? 'memory' : 'sqlite';
}

/**
 * Controller 계층 (카운터 직원)
 * HTTP 요청 파싱 → Service 호출 → HTTP 상태코드/JSON 변환만 담당합니다.
 * 비즈니스 계산이나 SQL 쿼리는 절대 직접 쓰지 않습니다.
 */
export function createStage7Controller(services: Record<StorageDriver, CouponService>): Hono<{
  Variables: RequestMetaVariables;
}> {
  const router = new Hono<{ Variables: RequestMetaVariables }>();

  router.use('*', requestMetaMiddleware);

  router.get('/coupons', (c) => {
    const driver = resolveDriver(c.req.query('storage'));
    const service = services[driver];
    const { coupons, repoDurationMs } = service.listCoupons();
    const requestId = c.get('requestId');
    const totalMs = Number((performance.now() - c.get('startedAt')).toFixed(3));

    const layerTrace: LayerTraceEntry[] = [
      {
        layer: 'middleware',
        title: '1. Middleware (입구 공통 처리)',
        metaphor: '방문증 번호(X-Request-Id)를 발급하고 스톱워치를 켰어요.',
        responsibility: '인증·CORS·로깅·요청ID·응답시간 측정',
        doesNotKnow: '쿠폰 비즈니스 규칙이나 SQL 문법',
        durationMs: 0.05,
        status: 'ok',
        detail: `X-Request-Id: ${requestId}`,
      },
      {
        layer: 'controller',
        title: '2. Controller (카운터 직원)',
        metaphor: `쿼리 파라미터 storage="${driver}"를 읽고 Service에 조회를 부탁했어요.`,
        responsibility: 'HTTP 파싱 · Service 호출 · 상태코드 변환',
        doesNotKnow: '할인율 규칙이나 SQLite 테이블 구조',
        durationMs: Math.max(0.05, Number((totalMs - repoDurationMs).toFixed(3))),
        status: 'ok',
        detail: `GET /api/stage7/coupons?storage=${driver}`,
      },
      {
        layer: 'service',
        title: '3. Service (주방 셰프)',
        metaphor: '주입받은 Repository 인터페이스에 목록 조회를 위임했어요.',
        responsibility: '비즈니스 규칙 검증 · 흐름 조율',
        doesNotKnow: 'HTTP 상태코드(200/400)나 실제 DB 엔진 종류',
        durationMs: repoDurationMs,
        status: 'ok',
        detail: 'couponService.listCoupons()',
      },
      {
        layer: 'repository',
        title: `4. Repository (${driver === 'sqlite' ? 'SQLite DB' : 'In-Memory'})`,
        metaphor:
          driver === 'sqlite'
            ? '실제 SQLite 파일 장부에서 쿠폰 행을 꺼내왔어요.'
            : '메모리 Map 창고에서 초고속으로 쿠폰을 꺼내왔어요.',
        responsibility: '실제 데이터 읽기/쓰기 (SQL 또는 Map)',
        doesNotKnow: '할인율 제한이나 HTTP 헤더',
        durationMs: repoDurationMs,
        status: 'ok',
        detail: `${service.storageLabel} · ${coupons.length}건`,
      },
    ];

    return c.json({
      ok: true,
      storage: driver,
      storageLabel: service.storageLabel,
      coupons,
      requestId,
      totalMs,
      layerTrace,
    });
  });

  router.post('/coupons/issue', async (c) => {
    const requestId = c.get('requestId');
    const startedAt = c.get('startedAt');
    const ctrlStart = performance.now();

    let rawBody: Record<string, unknown>;
    try {
      const parsed: unknown = await c.req.json();
      rawBody =
        typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
    } catch {
      return c.json({ ok: false, error: '유효한 JSON 요청 본문이 필요합니다.' }, 400);
    }

    const driver = resolveDriver(rawBody.storage);
    const service = services[driver];
    const code = typeof rawBody.code === 'string' ? rawBody.code : '';
    const userId = typeof rawBody.userId === 'string' ? rawBody.userId : '정규';
    const discountPercent = Number(rawBody.discountPercent);
    const minOrderAmount = Number(rawBody.minOrderAmount);
    const ctrlDurationMs = Number((performance.now() - ctrlStart).toFixed(3));

    try {
      const { coupon, serviceDurationMs, repoDurationMs } = service.issueCoupon({
        code,
        userId,
        discountPercent,
        minOrderAmount,
      });
      const totalMs = Number((performance.now() - startedAt).toFixed(3));
      const coupons = service.listCoupons().coupons;

      const layerTrace: LayerTraceEntry[] = [
        {
          layer: 'middleware',
          title: '1. Middleware (입구 공통 처리)',
          metaphor: '요청에 추적 번호(X-Request-Id)를 붙이고 통과시켰어요.',
          responsibility: '추적 ID · 실행 시간 · CORS · 공통 예외 처리',
          doesNotKnow: '쿠폰 발급 규칙',
          durationMs: 0.05,
          status: 'ok',
          detail: `X-Request-Id: ${requestId}`,
        },
        {
          layer: 'controller',
          title: '2. Controller (카운터 직원)',
          metaphor: `JSON에서 code="${code}", 할인율 ${discountPercent}%를 꺼내 셰프(Service)에게 넘겼어요.`,
          responsibility: 'HTTP 입력 추출 · HTTP 201 응답 포장',
          doesNotKnow: '5~50% 할인 규칙이나 DB 테이블 이름',
          durationMs: ctrlDurationMs,
          status: 'ok',
          detail: `POST /api/stage7/coupons/issue (storage=${driver})`,
        },
        {
          layer: 'service',
          title: '3. Service (주방 셰프 — 동일 코드 100% 재사용)',
          metaphor: '할인율(5~50%) · 최소주문(5,000원+) · 중복 코드 여부를 검사하고 저장을 지시했어요.',
          responsibility: '비즈니스 도메인 규칙 100% 책임',
          doesNotKnow: `지금 연결된 저장소가 ${driver}인지 전혀 몰라도 동작!`,
          durationMs: serviceDurationMs,
          status: 'ok',
          detail: `할인 ${coupon.discountPercent}% · 최소 ${coupon.minOrderAmount.toLocaleString()}원 통과`,
        },
        {
          layer: 'repository',
          title: `4. Repository (${driver === 'sqlite' ? 'SQLite 어댑터' : 'In-Memory 어댑터'})`,
          metaphor:
            driver === 'sqlite'
              ? 'SQLite INSERT 쿼리로 디스크 파일에 영구 저장했어요.'
              : 'In-Memory Map에 즉시 저장했어요. (테스트할 때 0.01ms 만에 끝나요!)',
          responsibility: '저장 기술 구현 (SQL / Memory / Postgres 교체 가능)',
          doesNotKnow: 'HTTP 상태코드나 쿠폰 비즈니스 정책',
          durationMs: repoDurationMs,
          status: 'ok',
          detail: `${service.storageLabel} · #${coupon.id} 저장 완료`,
        },
      ];

      return c.json(
        {
          ok: true,
          storage: driver,
          storageLabel: service.storageLabel,
          coupon,
          coupons,
          requestId,
          totalMs,
          layerTrace,
        },
        201,
      );
    } catch (err) {
      if (err instanceof DomainRuleError) {
        const totalMs = Number((performance.now() - startedAt).toFixed(3));
        const coupons = service.listCoupons().coupons;
        const isDuplicate = err.code === 'DUPLICATE_COUPON_CODE';

        const layerTrace: LayerTraceEntry[] = [
          {
            layer: 'middleware',
            title: '1. Middleware (입구 공통 처리)',
            metaphor: '요청 추적 ID를 붙이고 통과시켰어요.',
            responsibility: '공통 로깅 · 추적 ID',
            doesNotKnow: '도메인 규칙',
            durationMs: 0.05,
            status: 'ok',
            detail: `X-Request-Id: ${requestId}`,
          },
          {
            layer: 'controller',
            title: '2. Controller (카운터 직원)',
            metaphor: '요청 JSON을 꺼내 Service에 전달했고, 도메인 에러를 HTTP 상태코드로 번역했어요.',
            responsibility: 'DomainRuleError → HTTP 400/409 변환',
            doesNotKnow: '왜 거절됐는지 계산 로직',
            durationMs: ctrlDurationMs,
            status: 'ok',
            detail: `DomainRuleError(${err.code}) → HTTP ${err.statusCode}`,
          },
          {
            layer: 'service',
            title: '3. Service (주방 셰프 — 비즈니스 규칙 차단!)',
            metaphor: `셰프가 규칙 위반을 잡아냈어요: "${err.message}"`,
            responsibility: '비즈니스 정책 수호',
            doesNotKnow: 'HTTP / SQL 세부 구현',
            durationMs: Number((totalMs - ctrlDurationMs).toFixed(3)),
            status: 'error',
            detail: `${err.code}: ${err.message}`,
          },
          {
            layer: 'repository',
            title: `4. Repository (${driver === 'sqlite' ? 'SQLite' : 'In-Memory'})`,
            metaphor: isDuplicate
              ? '중복 조회(findByCode)만 수행하고 저장(save)은 차단됐어요.'
              : 'Service 단계에서 이미 거절되어 DB 창고는 아예 건드리지 않았어요!',
            responsibility: '데이터 저장',
            doesNotKnow: '비즈니스 규칙',
            durationMs: 0,
            status: isDuplicate ? 'error' : 'skipped',
            detail: isDuplicate ? '기존 코드 발견 → INSERT 중단' : 'DB 호출 0회 (사전 차단)',
          },
        ];

        return c.json(
          {
            ok: false,
            code: err.code,
            error: err.message,
            storage: driver,
            storageLabel: service.storageLabel,
            coupons,
            requestId,
            totalMs,
            layerTrace,
          },
          err.statusCode,
        );
      }

      return c.json({ ok: false, error: '예상치 못한 서버 오류가 발생했습니다.' }, 500);
    }
  });

  router.post('/reset', async (c) => {
    services.sqlite.reset();
    services.memory.reset();
    return c.json({ ok: true, sqliteCoupons: [], memoryCoupons: [] });
  });

  return router;
}
