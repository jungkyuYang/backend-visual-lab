import { randomBytes } from 'node:crypto';
import { Worker } from 'node:worker_threads';

import { Hono } from 'hono';

const ALLOWED_ORIGINS: ReadonlyArray<string> = [
  'http://localhost:5173',
  'https://jungkyu-dev-pro.vercel.app',
];

const WORKER_CPU_SCRIPT = `
const { parentPort, workerData, threadId } = require('node:worker_threads');
const { performance } = require('node:perf_hooks');

const targetMs = typeof workerData?.durationMs === 'number' ? workerData.durationMs : 600;
const started = performance.now();
while (performance.now() - started < targetMs) {
  // Intentional CPU-bound loop inside isolated worker thread
}
const actualMs = Number((performance.now() - started).toFixed(2));
if (parentPort) {
  parentPort.postMessage({ actualMs, threadId });
}
`;

interface WorkerResult {
  actualMs: number;
  threadId: number;
}

function clampDurationMs(raw: unknown): number {
  const num = typeof raw === 'number' && Number.isFinite(raw) ? raw : 600;
  return Math.round(Math.min(1500, Math.max(100, num)));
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

function runWorkerCpuLoop(durationMs: number): Promise<WorkerResult> {
  return new Promise<WorkerResult>((resolve, reject) => {
    const worker = new Worker(WORKER_CPU_SCRIPT, {
      eval: true,
      workerData: { durationMs },
    });

    let settled = false;

    worker.once('message', (msg: unknown) => {
      if (settled) return;
      settled = true;
      const obj = typeof msg === 'object' && msg !== null ? (msg as Record<string, unknown>) : {};
      const actualMs = typeof obj.actualMs === 'number' ? obj.actualMs : durationMs;
      const threadId = typeof obj.threadId === 'number' ? obj.threadId : worker.threadId;
      void worker.terminate().finally(() => {
        resolve({ actualMs, threadId });
      });
    });

    worker.once('error', (err: Error) => {
      if (settled) return;
      settled = true;
      void worker.terminate().finally(() => {
        reject(err);
      });
    });

    worker.once('exit', (code: number) => {
      if (settled) return;
      settled = true;
      reject(new Error(`Worker exited unexpectedly with code ${code}`));
    });
  });
}

export function createStage1Router(): Hono {
  const router = new Hono();

  router.get('/ping', (c) => {
    const receivedAt = Date.now();
    const started = performance.now();
    const id = `ping_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`;
    const respondedAt = Date.now();
    const durationMs = Number((performance.now() - started).toFixed(3));

    return c.json(
      {
        ok: true,
        id,
        receivedAt,
        respondedAt,
        durationMs,
        message: 'Event Loop가 막히지 않고 즉시 응답했습니다.',
      },
      200,
    );
  });

  router.post('/heavy-sync', async (c) => {
    const body = await parseJsonObject(c.req);
    const requestedMs = clampDurationMs(body.durationMs);

    const started = performance.now();
    while (performance.now() - started < requestedMs) {
      // Intentional synchronous CPU busy-loop blocking the main Event Loop
    }
    const actualMs = Number((performance.now() - started).toFixed(2));

    return c.json(
      {
        ok: true,
        mode: 'blocking' as const,
        requestedMs,
        actualMs,
        message: `메인 스레드 Event Loop를 ${actualMs}ms 동안 블로킹했습니다. 이 동안 들어온 다른 요청은 대기합니다.`,
      },
      200,
    );
  });

  router.post('/heavy-worker', async (c) => {
    const body = await parseJsonObject(c.req);
    const requestedMs = clampDurationMs(body.durationMs);

    const { actualMs, threadId } = await runWorkerCpuLoop(requestedMs);

    return c.json(
      {
        ok: true,
        mode: 'worker_thread' as const,
        requestedMs,
        actualMs,
        threadId,
        message: `Worker Thread(#${threadId})에서 ${actualMs}ms 동안 CPU 연산을 처리해 메인 Event Loop가 즉시 응답할 수 있었습니다.`,
      },
      200,
    );
  });

  router.get('/cors-check', (c) => {
    const origin = (c.req.query('origin') ?? '').trim();
    const rawMode = c.req.query('mode');
    const mode: 'strict' | 'open' = rawMode === 'open' ? 'open' : 'strict';

    if (mode === 'open') {
      const headers: Record<string, string> = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        Vary: 'Origin',
      };
      return c.json(
        {
          ok: true,
          origin,
          mode,
          allowed: true,
          headers,
          explanation:
            'Open 모드(*)는 모든 출처(Origin)의 요청을 허용합니다. 공개 API에는 편리하지만 쿠키/인증 정보(Credentials)와는 함께 쓸 수 없습니다.',
        },
        200,
      );
    }

    const allowed = origin.length > 0 && ALLOWED_ORIGINS.includes(origin);
    if (allowed) {
      const headers: Record<string, string> = {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Credentials': 'true',
        Vary: 'Origin',
      };
      return c.json(
        {
          ok: true,
          origin,
          mode,
          allowed: true,
          headers,
          explanation: `Strict 모드에서 '${origin}'은 서버 허용 목록(Allowlist)에 등록되어 있어 Access-Control-Allow-Origin 헤더를 발급합니다.`,
        },
        200,
      );
    }

    const headers: Record<string, string> = {
      Vary: 'Origin',
    };
    return c.json(
      {
        ok: true,
        origin,
        mode,
        allowed: false,
        headers,
        explanation: `Strict 모드에서 '${origin || '(빈 출처)'}'은 허용 목록(${ALLOWED_ORIGINS.join(', ')})에 없으므로 Access-Control-Allow-Origin 헤더를 내려주지 않아 브라우저가 응답 읽기를 차단합니다.`,
      },
      200,
    );
  });

  return router;
}
