import { EventEmitter } from 'node:events';

import { Hono } from 'hono';

export interface CachePayload {
  key: string;
  rate: number;
  loadedAt: string;
  dbHitNumber: number;
}

export interface PubSubLogEntry {
  id: string;
  from: 'A' | 'B';
  message: string;
  via: string;
  at: string;
}

interface BrokerEvent {
  id: string;
  from: 'A' | 'B';
  message: string;
  at: string;
}

const CACHE_TTL_MS = 3000;
const SLOW_DB_QUERY_MS = 180;

const BUCKET_CAPACITY = 5;
const BUCKET_REFILL_PER_SEC = 1;

const PUBSUB_CHANNEL = 'broadcast';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

type ParsedPublishInput =
  | { ok: true; senderNode: 'A' | 'B'; mode: 'local' | 'pubsub'; message: string }
  | { ok: false; error: string };

async function parsePublishInput(req: Request): Promise<ParsedPublishInput> {
  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    return { ok: false, error: '유효한 JSON 본문이 필요합니다.' };
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return { ok: false, error: 'JSON 객체 형식이 필요합니다.' };
  }

  const record = parsed as Record<string, unknown>;

  const senderNodeRaw = record.senderNode;
  if (senderNodeRaw !== 'A' && senderNodeRaw !== 'B') {
    return { ok: false, error: "senderNode는 'A' 또는 'B'여야 합니다." };
  }

  const modeRaw = record.mode;
  if (modeRaw !== 'local' && modeRaw !== 'pubsub') {
    return { ok: false, error: "mode는 'local' 또는 'pubsub'여야 합니다." };
  }

  const messageRaw = record.message;
  if (typeof messageRaw !== 'string' || messageRaw.trim().length === 0) {
    return { ok: false, error: '메시지(message)를 비워둘 수 없습니다.' };
  }

  return {
    ok: true,
    senderNode: senderNodeRaw,
    mode: modeRaw,
    message: messageRaw.trim(),
  };
}

export function createStage6Router(): Hono {
  const router = new Hono();

  // -------------------------------------------------------------------------
  // Lab 1: Cache Stampede vs Singleflight
  // -------------------------------------------------------------------------
  let dbHitCount = 0;
  let cacheValue: CachePayload | null = null;
  let expiresAt = 0;
  let inFlightPromise: Promise<CachePayload> | null = null;

  const isCacheValid = (nowMs: number): boolean => cacheValue !== null && nowMs < expiresAt;

  const loadFromSlowDb = async (): Promise<CachePayload> => {
    await sleep(SLOW_DB_QUERY_MS);
    dbHitCount += 1;
    const data: CachePayload = {
      key: 'usd_krw',
      rate: 1385.5,
      loadedAt: new Date().toISOString(),
      dbHitNumber: dbHitCount,
    };
    cacheValue = data;
    expiresAt = Date.now() + CACHE_TTL_MS;
    return data;
  };

  router.post('/cache/reset', (c) => {
    dbHitCount = 0;
    cacheValue = null;
    expiresAt = 0;
    inFlightPromise = null;
    return c.json({ ok: true, dbHitCount: 0, cacheValid: false }, 200);
  });

  router.get('/cache/naive', async (c) => {
    const now = Date.now();
    if (isCacheValid(now) && cacheValue !== null) {
      return c.json(
        {
          ok: true,
          source: 'cache',
          dbHitCount,
          data: cacheValue,
        },
        200,
      );
    }

    const data = await loadFromSlowDb();
    return c.json(
      {
        ok: true,
        source: 'db',
        dbHitCount,
        data,
      },
      200,
    );
  });

  router.get('/cache/singleflight', async (c) => {
    const now = Date.now();
    if (isCacheValid(now) && cacheValue !== null) {
      return c.json(
        {
          ok: true,
          source: 'cache',
          dbHitCount,
          data: cacheValue,
        },
        200,
      );
    }

    if (inFlightPromise !== null) {
      const data = await inFlightPromise;
      return c.json(
        {
          ok: true,
          source: 'coalesced',
          dbHitCount,
          data,
        },
        200,
      );
    }

    const loader = loadFromSlowDb();
    inFlightPromise = loader;
    try {
      const data = await loader;
      return c.json(
        {
          ok: true,
          source: 'db',
          dbHitCount,
          data,
        },
        200,
      );
    } finally {
      if (inFlightPromise === loader) {
        inFlightPromise = null;
      }
    }
  });

  router.get('/cache/stats', (c) => {
    const now = Date.now();
    const cacheValid = isCacheValid(now);
    const ttlRemainingMs = cacheValid ? Math.max(0, expiresAt - now) : 0;
    return c.json(
      {
        ok: true,
        dbHitCount,
        cacheValid,
        ttlRemainingMs,
      },
      200,
    );
  });

  // -------------------------------------------------------------------------
  // Lab 2: Token Bucket Rate Limiter
  // -------------------------------------------------------------------------
  let tokens = BUCKET_CAPACITY;
  let lastRefillMs = Date.now();

  const refillTokens = (nowMs: number): void => {
    const elapsedSec = Math.max(0, (nowMs - lastRefillMs) / 1000);
    if (elapsedSec > 0) {
      tokens = Math.min(BUCKET_CAPACITY, tokens + elapsedSec * BUCKET_REFILL_PER_SEC);
      lastRefillMs = nowMs;
    }
  };

  router.get('/ratelimit/request', (c) => {
    const nowMs = Date.now();
    refillTokens(nowMs);

    if (tokens >= 1) {
      tokens -= 1;
      const remainingTokens = Math.floor(tokens);
      return c.json(
        {
          ok: true,
          allowed: true,
          remainingTokens,
          capacity: BUCKET_CAPACITY,
        },
        200,
      );
    }

    const waitSec = (1 - tokens) / BUCKET_REFILL_PER_SEC;
    const retryAfterSec = Math.max(1, Math.ceil(waitSec));
    c.header('Retry-After', String(retryAfterSec));

    return c.json(
      {
        ok: false,
        allowed: false,
        remainingTokens: 0,
        retryAfterSec,
        capacity: BUCKET_CAPACITY,
      },
      429,
    );
  });

  router.post('/ratelimit/reset', (c) => {
    tokens = BUCKET_CAPACITY;
    lastRefillMs = Date.now();
    return c.json(
      {
        ok: true,
        remainingTokens: BUCKET_CAPACITY,
        capacity: BUCKET_CAPACITY,
      },
      200,
    );
  });

  // -------------------------------------------------------------------------
  // Lab 3: Multi-Node Pub/Sub (Server A & Server B)
  // -------------------------------------------------------------------------
  const nodeALog: PubSubLogEntry[] = [];
  const nodeBLog: PubSubLogEntry[] = [];
  const broker = new EventEmitter();
  let messageSeq = 0;

  broker.on(PUBSUB_CHANNEL, (event: BrokerEvent) => {
    nodeALog.push({
      id: event.id,
      from: event.from,
      message: event.message,
      via: 'pubsub',
      at: event.at,
    });
  });

  broker.on(PUBSUB_CHANNEL, (event: BrokerEvent) => {
    nodeBLog.push({
      id: event.id,
      from: event.from,
      message: event.message,
      via: 'pubsub',
      at: event.at,
    });
  });

  router.post('/pubsub/publish', async (c) => {
    const parsed = await parsePublishInput(c.req.raw);
    if (!parsed.ok) {
      return c.json({ ok: false, error: parsed.error }, 400);
    }

    messageSeq += 1;
    const id = `msg_${messageSeq}_${Date.now().toString(36)}`;
    const at = new Date().toISOString();

    if (parsed.mode === 'local') {
      const entry: PubSubLogEntry = {
        id,
        from: parsed.senderNode,
        message: parsed.message,
        via: 'local',
        at,
      };
      if (parsed.senderNode === 'A') {
        nodeALog.push(entry);
      } else {
        nodeBLog.push(entry);
      }
    } else {
      const event: BrokerEvent = {
        id,
        from: parsed.senderNode,
        message: parsed.message,
        at,
      };
      broker.emit(PUBSUB_CHANNEL, event);
    }

    return c.json(
      {
        ok: true,
        mode: parsed.mode,
        senderNode: parsed.senderNode,
        nodeA: [...nodeALog],
        nodeB: [...nodeBLog],
      },
      200,
    );
  });

  router.get('/pubsub/state', (c) =>
    c.json(
      {
        ok: true,
        nodeA: [...nodeALog],
        nodeB: [...nodeBLog],
      },
      200,
    ),
  );

  router.post('/pubsub/reset', (c) => {
    nodeALog.length = 0;
    nodeBLog.length = 0;
    return c.json(
      {
        ok: true,
        nodeA: [],
        nodeB: [],
      },
      200,
    );
  });

  return router;
}
