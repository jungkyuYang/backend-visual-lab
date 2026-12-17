import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import { Hono } from 'hono';

import type { LabDatabase } from '../db/sqlite.js';

const JWT_SECRET =
  process.env.STAGE2_JWT_SECRET ?? 'backend-visual-lab-stage2-hs256-secret-key';

interface JwtHeader {
  alg: 'HS256';
  typ: 'JWT';
}

interface JwtPayload {
  sub: string;
  iat: number;
  exp: number;
  iss: string;
  jti: string;
}

type VerifyJwtResult =
  | { ok: true; header: Record<string, unknown>; payload: JwtPayload; remainingSec: number }
  | { ok: false; code: 'MISSING_TOKEN' | 'INVALID_SIGNATURE' | 'TOKEN_EXPIRED'; error: string };

function base64UrlEncodeJson(value: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

function base64UrlDecodeJson(segment: string): Record<string, unknown> | null {
  try {
    const json = Buffer.from(segment, 'base64url').toString('utf8');
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function signHmacSha256(signingInput: string): string {
  return createHmac('sha256', JWT_SECRET).update(signingInput).digest('base64url');
}

function createSignedAccessToken(
  username: string,
  accessTtlSec: number,
): {
  token: string;
  decodedHeader: Record<string, unknown>;
  decodedPayload: Record<string, unknown>;
} {
  const nowSec = Date.now() / 1000;
  const header: JwtHeader = { alg: 'HS256', typ: 'JWT' };
  const payload: JwtPayload = {
    sub: username,
    iat: Math.floor(nowSec),
    exp: Number((nowSec + accessTtlSec).toFixed(3)),
    iss: 'backend-visual-lab',
    jti: randomBytes(8).toString('hex'),
  };

  const decodedHeader: Record<string, unknown> = { ...header };
  const decodedPayload: Record<string, unknown> = { ...payload };

  const encodedHeader = base64UrlEncodeJson(decodedHeader);
  const encodedPayload = base64UrlEncodeJson(decodedPayload);
  const signature = signHmacSha256(`${encodedHeader}.${encodedPayload}`);

  return {
    token: `${encodedHeader}.${encodedPayload}.${signature}`,
    decodedHeader,
    decodedPayload,
  };
}

function verifySignedAccessToken(token: string): VerifyJwtResult {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return {
      ok: false,
      code: 'MISSING_TOKEN',
      error: '유효한 JWT 형식(header.payload.signature)이 아닙니다.',
    };
  }

  const encodedHeader = parts[0];
  const encodedPayload = parts[1];
  const providedSig = parts[2];
  if (!encodedHeader || !encodedPayload || !providedSig) {
    return {
      ok: false,
      code: 'MISSING_TOKEN',
      error: 'JWT 세그먼트가 비어 있습니다.',
    };
  }

  const expectedSig = signHmacSha256(`${encodedHeader}.${encodedPayload}`);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return {
      ok: false,
      code: 'INVALID_SIGNATURE',
      error: 'HMAC-SHA256 서명 검증에 실패했습니다. 토큰이 변조되었을 수 있습니다.',
    };
  }

  const header = base64UrlDecodeJson(encodedHeader);
  const payloadObj = base64UrlDecodeJson(encodedPayload);
  if (!header || !payloadObj) {
    return {
      ok: false,
      code: 'INVALID_SIGNATURE',
      error: 'JWT 헤더 또는 페이로드를 디코딩할 수 없습니다.',
    };
  }

  const sub = payloadObj.sub;
  const iat = payloadObj.iat;
  const exp = payloadObj.exp;
  const iss = payloadObj.iss;
  const jti = payloadObj.jti;

  if (
    typeof sub !== 'string' ||
    typeof iat !== 'number' ||
    typeof exp !== 'number' ||
    typeof iss !== 'string' ||
    typeof jti !== 'string'
  ) {
    return {
      ok: false,
      code: 'INVALID_SIGNATURE',
      error: 'JWT 필수 클레임(sub, exp)이 손상되었습니다.',
    };
  }

  const nowSec = Date.now() / 1000;
  if (nowSec >= exp) {
    return {
      ok: false,
      code: 'TOKEN_EXPIRED',
      error: 'Access Token이 만료되었습니다. Refresh Token으로 새 토큰을 발급받으세요.',
    };
  }

  return {
    ok: true,
    header,
    payload: { sub, iat, exp, iss, jti },
    remainingSec: Number(Math.max(0, exp - nowSec).toFixed(2)),
  };
}

function generateRefreshToken(): string {
  return `rt_${randomBytes(24).toString('base64url')}`;
}

function clampAccessTtlSec(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return 5;
  }
  return Number(Math.min(3600, Math.max(0.1, raw)).toFixed(3));
}

async function parseJsonObject(req: { json: () => Promise<unknown> }): Promise<Record<string, unknown>> {
  try {
    const parsed: unknown = await req.json();
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function createStage2Router(db: LabDatabase): Hono {
  db.raw.exec(`
    CREATE TABLE IF NOT EXISTS stage2_refresh_tokens (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  const router = new Hono();

  router.post('/login', async (c) => {
    const body = await parseJsonObject(c.req);
    const rawUsername = typeof body.username === 'string' ? body.username.trim() : '';
    const username = rawUsername.length > 0 ? rawUsername : '정규';
    const accessTtlSec = clampAccessTtlSec(body.accessTtlSec);

    const { token: accessToken, decodedHeader, decodedPayload } = createSignedAccessToken(
      username,
      accessTtlSec,
    );
    const refreshToken = generateRefreshToken();
    const createdAt = new Date().toISOString();

    db.raw
      .prepare(
        'INSERT INTO stage2_refresh_tokens (token, user_id, revoked, created_at) VALUES (?, ?, 0, ?)',
      )
      .run(refreshToken, username, createdAt);

    return c.json(
      {
        ok: true,
        accessToken,
        refreshToken,
        expiresInSec: accessTtlSec,
        decodedHeader,
        decodedPayload,
      },
      200,
    );
  });

  router.get('/me', (c) => {
    const authHeader = c.req.header('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return c.json(
        {
          ok: false,
          code: 'MISSING_TOKEN',
          error: 'Authorization: Bearer <token> 헤더가 필요합니다.',
        },
        401,
      );
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (token.length === 0) {
      return c.json(
        {
          ok: false,
          code: 'MISSING_TOKEN',
          error: 'Bearer 토큰이 비어 있습니다.',
        },
        401,
      );
    }

    const verification = verifySignedAccessToken(token);
    if (!verification.ok) {
      return c.json(
        {
          ok: false,
          code: verification.code,
          error: verification.error,
        },
        401,
      );
    }

    return c.json(
      {
        ok: true,
        user: verification.payload.sub,
        exp: verification.payload.exp,
        remainingSec: verification.remainingSec,
      },
      200,
    );
  });

  router.post('/refresh', async (c) => {
    const body = await parseJsonObject(c.req);
    const refreshToken = typeof body.refreshToken === 'string' ? body.refreshToken.trim() : '';
    const accessTtlSec = clampAccessTtlSec(body.accessTtlSec);

    if (refreshToken.length === 0) {
      return c.json(
        {
          ok: false,
          code: 'INVALID_REFRESH_TOKEN',
          error: '유효하지 않은 Refresh Token입니다.',
        },
        401,
      );
    }

    const updateResult = db.raw
      .prepare('UPDATE stage2_refresh_tokens SET revoked = 1 WHERE token = ? AND revoked = 0')
      .run(refreshToken);

    if (Number(updateResult.changes) === 0) {
      const existing = db.raw
        .prepare('SELECT revoked FROM stage2_refresh_tokens WHERE token = ?')
        .get(refreshToken) as Record<string, unknown> | undefined;

      if (existing && Number(existing.revoked) === 1) {
        return c.json(
          {
            ok: false,
            code: 'TOKEN_REUSE_DETECTED',
            error:
              '이미 사용되어 폐기된 Refresh Token이 재사용되었습니다! (동시 갱신 충돌 또는 탈취 의심)',
          },
          401,
        );
      }

      return c.json(
        {
          ok: false,
          code: 'INVALID_REFRESH_TOKEN',
          error: '유효하지 않은 Refresh Token입니다.',
        },
        401,
      );
    }

    const ownerRow = db.raw
      .prepare('SELECT user_id FROM stage2_refresh_tokens WHERE token = ?')
      .get(refreshToken) as Record<string, unknown> | undefined;
    const username =
      ownerRow && typeof ownerRow.user_id === 'string' && ownerRow.user_id.length > 0
        ? ownerRow.user_id
        : '정규';

    // Simulate realistic auth DB round-trip latency while atomic revoke already guards concurrency
    await sleep(25);

    const nextRefreshToken = generateRefreshToken();
    const createdAt = new Date().toISOString();
    db.raw
      .prepare(
        'INSERT INTO stage2_refresh_tokens (token, user_id, revoked, created_at) VALUES (?, ?, 0, ?)',
      )
      .run(nextRefreshToken, username, createdAt);

    const { token: nextAccessToken } = createSignedAccessToken(username, accessTtlSec);

    return c.json(
      {
        ok: true,
        accessToken: nextAccessToken,
        refreshToken: nextRefreshToken,
        rotatedFrom: refreshToken,
      },
      200,
    );
  });

  router.post('/reset', (c) => {
    db.raw.exec('DELETE FROM stage2_refresh_tokens');
    return c.json({ ok: true }, 200);
  });

  return router;
}
