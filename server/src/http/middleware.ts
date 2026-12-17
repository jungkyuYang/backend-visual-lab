import crypto from 'node:crypto';

import type { MiddlewareHandler } from 'hono';

export interface AppVariables {
  requestId: string;
}

export const securityHeadersMiddleware: MiddlewareHandler<{ Variables: AppVariables }> = async (
  c,
  next,
) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
};

export function createRequestContextMiddleware(
  logRequests: boolean,
): MiddlewareHandler<{ Variables: AppVariables }> {
  return async (c, next) => {
    const incomingId = c.req.header('x-request-id')?.trim();
    const requestId =
      incomingId && incomingId.length <= 36 ? incomingId : crypto.randomUUID().slice(0, 8);
    c.set('requestId', requestId);

    const start = performance.now();
    await next();
    if (!c.res.headers.has('X-Request-Id')) {
      c.header('X-Request-Id', requestId);
    }

    if (logRequests && c.req.path.startsWith('/api/')) {
      const durationMs = (performance.now() - start).toFixed(1);
      console.info(
        `[backend-visual-lab][${requestId}] ${c.req.method} ${c.req.path} -> ${c.res.status} (${durationMs}ms)`,
      );
    }
  };
}
