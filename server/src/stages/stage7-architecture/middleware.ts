import type { MiddlewareHandler } from 'hono';

export interface RequestMetaVariables {
  requestId: string;
  startedAt: number;
}

/**
 * Middleware 계층 (입구 보안/로깅 담당)
 * 모든 요청에 공통으로 필요한 requestId 발급과 처리 시간 측정을 한 곳에서 처리합니다.
 */
export const requestMetaMiddleware: MiddlewareHandler<{
  Variables: RequestMetaVariables;
}> = async (c, next) => {
  const requestId = `arch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const startedAt = performance.now();
  c.set('requestId', requestId);
  c.set('startedAt', startedAt);
  await next();
  const elapsed = (performance.now() - startedAt).toFixed(3);
  c.header('X-Request-Id', requestId);
  c.header('X-Response-Time-Ms', elapsed);
};
