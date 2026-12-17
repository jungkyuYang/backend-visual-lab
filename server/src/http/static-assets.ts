import fs from 'node:fs';
import path from 'node:path';

import type { MiddlewareHandler } from 'hono';

const MIME_BY_EXT: Readonly<Record<string, string>> = {
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

export function createStaticAssetMiddleware(staticWebDir: string): MiddlewareHandler {
  const resolvedRoot = path.resolve(staticWebDir);
  const rootPrefix = resolvedRoot.endsWith(path.sep) ? resolvedRoot : `${resolvedRoot}${path.sep}`;

  return async (c, next) => {
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      return next();
    }

    const relativeRequestPath = c.req.path.replace(/^\/+/, '');
    const candidatePath = path.resolve(resolvedRoot, relativeRequestPath);

    // Strictly prevent path traversal outside staticWebDir
    if (!candidatePath.startsWith(rootPrefix) || !fs.existsSync(candidatePath)) {
      return next();
    }

    const stat = fs.statSync(candidatePath);
    if (!stat.isFile()) {
      return next();
    }

    const ext = path.extname(candidatePath).toLowerCase();
    const contentType = MIME_BY_EXT[ext] ?? 'application/octet-stream';
    const body = fs.readFileSync(candidatePath);
    const cacheControl = c.req.path.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache';

    return new Response(c.req.method === 'HEAD' ? null : body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(body.byteLength),
        'Cache-Control': cacheControl,
      },
    });
  };
}
