import { Hono } from 'hono';

import type { LabDatabase, OrderRow, SqlExecutionLog } from '../db/sqlite.js';

export interface TraceStep {
  id: 'client' | 'server' | 'database' | 'response';
  label: string;
  metaphor: string;
  status: 'ok' | 'error' | 'skipped';
  detail: string;
}

export interface RequestTrace {
  requestId: string;
  timestamp: string;
  method: string;
  path: string;
  statusCode: number;
  statusText: string;
  totalDurationMs: number;
  rawRequest: string;
  sqlLog: SqlExecutionLog | null;
  steps: TraceStep[];
  tableSnapshot: OrderRow[];
}

const STATUS_TEXT: Record<number, string> = {
  200: '200 OK — 요청한 일을 정상 처리했어요',
  201: '201 Created — 새 주문이 장부(DB)에 새로 기록됐어요',
  400: '400 Bad Request — 주문서 내용이 잘못돼서 주방에서 거절했어요',
  404: '404 Not Found — 그 번호의 주문을 장부에서 찾을 수 없어요',
  500: '500 Internal Server Error — 주방(서버) 내부에서 예상치 못한 문제가 생겼어요',
};

function makeRequestId(): string {
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function buildRawHttp(method: string, path: string, body?: unknown): string {
  const lines = [`${method} ${path} HTTP/1.1`, 'Host: localhost:4000'];
  if (body !== undefined) {
    lines.push('Content-Type: application/json', '', JSON.stringify(body, null, 2));
  }
  return lines.join('\n');
}

function parsePositiveIntId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export function createStage0Router(db: LabDatabase): Hono {
  const router = new Hono();

  router.get('/orders', (c) => {
    const started = performance.now();
    const { rows, sqlLog } = db.listOrders();
    const totalDurationMs = Number((performance.now() - started).toFixed(3));

    const trace: RequestTrace = {
      requestId: makeRequestId(),
      timestamp: new Date().toISOString(),
      method: 'GET',
      path: '/api/stage0/orders',
      statusCode: 200,
      statusText: STATUS_TEXT[200] ?? '200 OK',
      totalDurationMs,
      rawRequest: buildRawHttp('GET', '/api/stage0/orders'),
      sqlLog,
      steps: [
        {
          id: 'client',
          label: '1. 브라우저 요청 (HTTP GET)',
          metaphor: '손님이 "지금 주문 목록 좀 보여주세요!" 하고 요청서를 보냈어요.',
          status: 'ok',
          detail: 'GET /api/stage0/orders',
        },
        {
          id: 'server',
          label: '2. 서버 라우팅 (Node.js :4000)',
          metaphor: '카운터 직원이 GET 주문서를 보고 "조회 담당"으로 연결했어요.',
          status: 'ok',
          detail: 'Hono 라우터가 GET /orders 핸들러 실행',
        },
        {
          id: 'database',
          label: '3. DB 조회 (SQLite)',
          metaphor: `장부에서 현재 적혀 있는 주문 ${rows.length}건을 최신순으로 꺼내왔어요.`,
          status: 'ok',
          detail: `${sqlLog.sql} (${sqlLog.durationMs}ms)`,
        },
        {
          id: 'response',
          label: '4. JSON 응답 반환 (200 OK)',
          metaphor: '주문 목록을 JSON 접시에 담아 손님에게 돌려줬어요.',
          status: 'ok',
          detail: `200 OK · ${rows.length}건 반환`,
        },
      ],
      tableSnapshot: rows,
    };

    return c.json({ ok: true, data: rows, trace }, 200);
  });

  router.get('/orders/:id', (c) => {
    const started = performance.now();
    const rawId = c.req.param('id');
    const id = parsePositiveIntId(rawId);

    if (id === null) {
      const snapshot = db.listOrders().rows;
      const trace: RequestTrace = {
        requestId: makeRequestId(),
        timestamp: new Date().toISOString(),
        method: 'GET',
        path: `/api/stage0/orders/${rawId}`,
        statusCode: 400,
        statusText: STATUS_TEXT[400] ?? '400 Bad Request',
        totalDurationMs: Number((performance.now() - started).toFixed(3)),
        rawRequest: buildRawHttp('GET', `/api/stage0/orders/${rawId}`),
        sqlLog: null,
        steps: [
          {
            id: 'client',
            label: '1. 브라우저 요청 (HTTP GET)',
            metaphor: `손님이 "${rawId}"번 주문을 찾아달라고 요청했어요.`,
            status: 'ok',
            detail: `GET /api/stage0/orders/${rawId}`,
          },
          {
            id: 'server',
            label: '2. 서버 입력 검증 실패',
            metaphor: '주문 번호는 양의 정수여야 하는데 글자나 음수가 들어와서 주방 앞에서 바로 막았어요.',
            status: 'error',
            detail: `잘못된 id 파라미터: "${rawId}"`,
          },
          {
            id: 'database',
            label: '3. DB 조회 생략',
            metaphor: '잘못된 요청은 창고(DB)까지 가지도 않고 미리 차단해 DB를 보호해요.',
            status: 'skipped',
            detail: 'SQL 실행 안 함',
          },
          {
            id: 'response',
            label: '4. 오류 응답 반환 (400)',
            metaphor: '손님에게 "주문 번호를 숫자로 다시 보내주세요!"라고 안내했어요.',
            status: 'error',
            detail: '400 Bad Request',
          },
        ],
        tableSnapshot: snapshot,
      };
      return c.json({ ok: false, error: '주문 번호(id)는 1 이상의 숫자여야 합니다.', trace }, 400);
    }

    const { row, sqlLog } = db.findOrderById(id);
    const snapshot = db.listOrders().rows;
    const totalDurationMs = Number((performance.now() - started).toFixed(3));

    if (!row) {
      const trace: RequestTrace = {
        requestId: makeRequestId(),
        timestamp: new Date().toISOString(),
        method: 'GET',
        path: `/api/stage0/orders/${id}`,
        statusCode: 404,
        statusText: STATUS_TEXT[404] ?? '404 Not Found',
        totalDurationMs,
        rawRequest: buildRawHttp('GET', `/api/stage0/orders/${id}`),
        sqlLog,
        steps: [
          {
            id: 'client',
            label: '1. 브라우저 요청 (HTTP GET)',
            metaphor: `손님이 #${id}번 주문을 조회해달라고 요청했어요.`,
            status: 'ok',
            detail: `GET /api/stage0/orders/${id}`,
          },
          {
            id: 'server',
            label: '2. 서버 검증 통과',
            metaphor: '번호 형식이 올바르니 장부에서 찾아보기로 했어요.',
            status: 'ok',
            detail: `id=${id} 검증 통과`,
          },
          {
            id: 'database',
            label: '3. DB 조회 결과 없음 (0건)',
            metaphor: `장부를 뒤져봤지만 #${id}번 주문은 존재하지 않았어요.`,
            status: 'error',
            detail: `${sqlLog.sql} [params: ${id}] → 0 rows`,
          },
          {
            id: 'response',
            label: '4. 없음 응답 반환 (404)',
            metaphor: '"요청하신 번호의 주문은 장부에 없어요!" (404 Not Found)',
            status: 'error',
            detail: '404 Not Found',
          },
        ],
        tableSnapshot: snapshot,
      };
      return c.json({ ok: false, error: `#${id}번 주문을 찾을 수 없습니다.`, trace }, 404);
    }

    const trace: RequestTrace = {
      requestId: makeRequestId(),
      timestamp: new Date().toISOString(),
      method: 'GET',
      path: `/api/stage0/orders/${id}`,
      statusCode: 200,
      statusText: STATUS_TEXT[200] ?? '200 OK',
      totalDurationMs,
      rawRequest: buildRawHttp('GET', `/api/stage0/orders/${id}`),
      sqlLog,
      steps: [
        {
          id: 'client',
          label: '1. 브라우저 요청 (HTTP GET)',
          metaphor: `손님이 #${id}번 주문을 조회했어요.`,
          status: 'ok',
          detail: `GET /api/stage0/orders/${id}`,
        },
        {
          id: 'server',
          label: '2. 서버 검증 통과',
          metaphor: '번호 형식이 올바릅니다.',
          status: 'ok',
          detail: `id=${id}`,
        },
        {
          id: 'database',
          label: '3. DB 단건 조회 성공',
          metaphor: `장부에서 #${id}번 "${row.menu}" 주문을 찾았어요.`,
          status: 'ok',
          detail: `${sqlLog.sql} [params: ${id}] (${sqlLog.durationMs}ms)`,
        },
        {
          id: 'response',
          label: '4. JSON 응답 반환 (200 OK)',
          metaphor: '찾은 주문을 돌려줬어요.',
          status: 'ok',
          detail: `200 OK · #${row.id} ${row.menu}`,
        },
      ],
      tableSnapshot: snapshot,
    };

    return c.json({ ok: true, data: row, trace }, 200);
  });

  router.post('/orders', async (c) => {
    const started = performance.now();
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      const snapshot = db.listOrders().rows;
      const trace: RequestTrace = {
        requestId: makeRequestId(),
        timestamp: new Date().toISOString(),
        method: 'POST',
        path: '/api/stage0/orders',
        statusCode: 400,
        statusText: STATUS_TEXT[400] ?? '400 Bad Request',
        totalDurationMs: Number((performance.now() - started).toFixed(3)),
        rawRequest: 'POST /api/stage0/orders HTTP/1.1\nContent-Type: application/json\n\n<유효하지 않은 JSON>',
        sqlLog: null,
        steps: [
          {
            id: 'client',
            label: '1. 브라우저 요청 (HTTP POST)',
            metaphor: '손님이 주문서를 보냈지만 글자가 깨져(JSON 문법 오류) 있었어요.',
            status: 'ok',
            detail: 'POST /api/stage0/orders',
          },
          {
            id: 'server',
            label: '2. JSON 파싱 실패',
            metaphor: '주방에서 주문서를 읽을 수 없어 바로 돌려보냈어요.',
            status: 'error',
            detail: 'JSON.parse 실패',
          },
          {
            id: 'database',
            label: '3. DB 저장 생략',
            metaphor: '읽을 수 없는 주문은 장부에 적지 않아요.',
            status: 'skipped',
            detail: 'SQL 실행 안 함',
          },
          {
            id: 'response',
            label: '4. 오류 응답 반환 (400)',
            metaphor: '400 Bad Request로 올바른 JSON 형식을 요청했어요.',
            status: 'error',
            detail: '400 Bad Request',
          },
        ],
        tableSnapshot: snapshot,
      };
      return c.json({ ok: false, error: '유효한 JSON 본문이 필요합니다.', trace }, 400);
    }

    const bodyObj =
      typeof rawBody === 'object' && rawBody !== null
        ? (rawBody as Record<string, unknown>)
        : {};
    const menu = typeof bodyObj.menu === 'string' ? bodyObj.menu.trim() : '';
    const customer =
      typeof bodyObj.customer === 'string' && bodyObj.customer.trim().length > 0
        ? bodyObj.customer.trim()
        : '손님';
    const quantity = typeof bodyObj.quantity === 'number' ? bodyObj.quantity : Number.NaN;

    const validationError =
      menu.length === 0
        ? '메뉴 이름(menu)을 비워둘 수 없습니다.'
        : menu.length > 80
          ? '메뉴 이름은 80자 이하여야 합니다.'
          : !Number.isInteger(quantity) || quantity < 1 || quantity > 20
            ? '수량(quantity)은 1 이상 20 이하의 정수여야 합니다.'
            : null;

    if (validationError) {
      const snapshot = db.listOrders().rows;
      const trace: RequestTrace = {
        requestId: makeRequestId(),
        timestamp: new Date().toISOString(),
        method: 'POST',
        path: '/api/stage0/orders',
        statusCode: 400,
        statusText: STATUS_TEXT[400] ?? '400 Bad Request',
        totalDurationMs: Number((performance.now() - started).toFixed(3)),
        rawRequest: buildRawHttp('POST', '/api/stage0/orders', rawBody),
        sqlLog: null,
        steps: [
          {
            id: 'client',
            label: '1. 브라우저 요청 (HTTP POST)',
            metaphor: '손님이 새 주문서를 카운터에 제출했어요.',
            status: 'ok',
            detail: `POST /api/stage0/orders`,
          },
          {
            id: 'server',
            label: '2. 서버 입력 검증 거절 (Validation)',
            metaphor: `주방 검수에서 탈락! 이유: "${validationError}"`,
            status: 'error',
            detail: validationError,
          },
          {
            id: 'database',
            label: '3. DB 저장 생략 (안전 차단)',
            metaphor: '프론트엔드 검증을 우회해도 백엔드가 마지막 방어선 역할을 해서 엉터리 데이터가 장부에 들어가지 않아요.',
            status: 'skipped',
            detail: 'SQL 실행 안 함',
          },
          {
            id: 'response',
            label: '4. 오류 응답 반환 (400 Bad Request)',
            metaphor: '잘못된 부분을 정확히 알려주며 400 상태코드를 돌려줬어요.',
            status: 'error',
            detail: `400 Bad Request · ${validationError}`,
          },
        ],
        tableSnapshot: snapshot,
      };
      return c.json({ ok: false, error: validationError, trace }, 400);
    }

    const { row, sqlLog } = db.insertOrder({ menu, quantity, customer });
    const snapshot = db.listOrders().rows;
    const totalDurationMs = Number((performance.now() - started).toFixed(3));

    const trace: RequestTrace = {
      requestId: makeRequestId(),
      timestamp: new Date().toISOString(),
      method: 'POST',
      path: '/api/stage0/orders',
      statusCode: 201,
      statusText: STATUS_TEXT[201] ?? '201 Created',
      totalDurationMs,
      rawRequest: buildRawHttp('POST', '/api/stage0/orders', { menu, quantity, customer }),
      sqlLog,
      steps: [
        {
          id: 'client',
          label: '1. 브라우저 요청 (HTTP POST)',
          metaphor: `${customer}님이 "${menu} ${quantity}개" 주문서를 JSON으로 보냈어요.`,
          status: 'ok',
          detail: `POST /api/stage0/orders`,
        },
        {
          id: 'server',
          label: '2. 서버 검증 통과',
          metaphor: '메뉴 이름과 수량(1~20)이 정상인지 주방에서 확인을 마쳤어요.',
          status: 'ok',
          detail: `menu="${menu}", quantity=${quantity}`,
        },
        {
          id: 'database',
          label: '3. DB 영구 기록 (SQLite INSERT)',
          metaphor: `장부에 새 번호 #${row.id}를 붙여서 디스크 파일에 안전하게 기록했어요. (서버를 껐다 켜도 남아요!)`,
          status: 'ok',
          detail: `${sqlLog.sql} (${sqlLog.durationMs}ms)`,
        },
        {
          id: 'response',
          label: '4. 생성 완료 응답 (201 Created)',
          metaphor: '새로 만들어진 영수증(#ID 포함)과 함께 201 상태코드를 돌려줬어요.',
          status: 'ok',
          detail: `201 Created · #${row.id} ${row.menu}`,
        },
      ],
      tableSnapshot: snapshot,
    };

    return c.json({ ok: true, data: row, trace }, 201);
  });

  router.delete('/orders/:id', (c) => {
    const started = performance.now();
    const rawId = c.req.param('id');
    const id = parsePositiveIntId(rawId);

    if (id === null) {
      const snapshot = db.listOrders().rows;
      const trace: RequestTrace = {
        requestId: makeRequestId(),
        timestamp: new Date().toISOString(),
        method: 'DELETE',
        path: `/api/stage0/orders/${rawId}`,
        statusCode: 400,
        statusText: STATUS_TEXT[400] ?? '400 Bad Request',
        totalDurationMs: Number((performance.now() - started).toFixed(3)),
        rawRequest: buildRawHttp('DELETE', `/api/stage0/orders/${rawId}`),
        sqlLog: null,
        steps: [
          {
            id: 'client',
            label: '1. 브라우저 요청 (HTTP DELETE)',
            metaphor: `손님이 "${rawId}"번 주문을 취소해달라고 했어요.`,
            status: 'ok',
            detail: `DELETE /api/stage0/orders/${rawId}`,
          },
          {
            id: 'server',
            label: '2. 서버 입력 검증 실패',
            metaphor: '번호가 숫자가 아니어서 바로 거절했어요.',
            status: 'error',
            detail: `잘못된 id: "${rawId}"`,
          },
          {
            id: 'database',
            label: '3. DB 삭제 생략',
            metaphor: '장부를 건드리지 않았어요.',
            status: 'skipped',
            detail: 'SQL 실행 안 함',
          },
          {
            id: 'response',
            label: '4. 오류 응답 반환 (400)',
            metaphor: '400 Bad Request를 돌려줬어요.',
            status: 'error',
            detail: '400 Bad Request',
          },
        ],
        tableSnapshot: snapshot,
      };
      return c.json({ ok: false, error: '주문 번호(id)는 1 이상의 숫자여야 합니다.', trace }, 400);
    }

    const { deleted, sqlLog } = db.deleteOrderById(id);
    const snapshot = db.listOrders().rows;
    const totalDurationMs = Number((performance.now() - started).toFixed(3));

    if (!deleted) {
      const trace: RequestTrace = {
        requestId: makeRequestId(),
        timestamp: new Date().toISOString(),
        method: 'DELETE',
        path: `/api/stage0/orders/${id}`,
        statusCode: 404,
        statusText: STATUS_TEXT[404] ?? '404 Not Found',
        totalDurationMs,
        rawRequest: buildRawHttp('DELETE', `/api/stage0/orders/${id}`),
        sqlLog,
        steps: [
          {
            id: 'client',
            label: '1. 브라우저 요청 (HTTP DELETE)',
            metaphor: `#${id}번 주문을 취소해달라고 요청했어요.`,
            status: 'ok',
            detail: `DELETE /api/stage0/orders/${id}`,
          },
          {
            id: 'server',
            label: '2. 서버 검증 통과',
            metaphor: '장부에서 해당 번호 삭제를 시도했어요.',
            status: 'ok',
            detail: `id=${id}`,
          },
          {
            id: 'database',
            label: '3. 삭제할 행 없음 (0건)',
            metaphor: `#${id}번 주문이 이미 없거나 처음부터 존재하지 않았어요.`,
            status: 'error',
            detail: `${sqlLog.sql} [params: ${id}] → 0 deleted`,
          },
          {
            id: 'response',
            label: '4. 없음 응답 반환 (404)',
            metaphor: '없는 주문은 지울 수 없다고 404로 알려줬어요.',
            status: 'error',
            detail: '404 Not Found',
          },
        ],
        tableSnapshot: snapshot,
      };
      return c.json({ ok: false, error: `#${id}번 주문이 존재하지 않습니다.`, trace }, 404);
    }

    const trace: RequestTrace = {
      requestId: makeRequestId(),
      timestamp: new Date().toISOString(),
      method: 'DELETE',
      path: `/api/stage0/orders/${id}`,
      statusCode: 200,
      statusText: STATUS_TEXT[200] ?? '200 OK',
      totalDurationMs,
      rawRequest: buildRawHttp('DELETE', `/api/stage0/orders/${id}`),
      sqlLog,
      steps: [
        {
          id: 'client',
          label: '1. 브라우저 요청 (HTTP DELETE)',
          metaphor: `#${id}번 주문 취소를 요청했어요.`,
          status: 'ok',
          detail: `DELETE /api/stage0/orders/${id}`,
        },
        {
          id: 'server',
          label: '2. 서버 검증 통과',
          metaphor: '정상적인 취소 요청이에요.',
          status: 'ok',
          detail: `id=${id}`,
        },
        {
          id: 'database',
          label: '3. DB 행 삭제 (SQLite DELETE)',
          metaphor: `장부에서 #${id}번 주문을 깨끗하게 지웠어요.`,
          status: 'ok',
          detail: `${sqlLog.sql} [params: ${id}] (${sqlLog.durationMs}ms)`,
        },
        {
          id: 'response',
          label: '4. 완료 응답 반환 (200 OK)',
          metaphor: '취소가 완료됐다고 알려줬어요.',
          status: 'ok',
          detail: `200 OK · #${id} 삭제 완료`,
        },
      ],
      tableSnapshot: snapshot,
    };

    return c.json({ ok: true, data: { deletedId: id }, trace }, 200);
  });

  router.post('/reset', (c) => {
    const started = performance.now();
    const { rows, sqlLog } = db.resetOrders();
    const totalDurationMs = Number((performance.now() - started).toFixed(3));

    const trace: RequestTrace = {
      requestId: makeRequestId(),
      timestamp: new Date().toISOString(),
      method: 'POST',
      path: '/api/stage0/reset',
      statusCode: 200,
      statusText: STATUS_TEXT[200] ?? '200 OK',
      totalDurationMs,
      rawRequest: buildRawHttp('POST', '/api/stage0/reset'),
      sqlLog,
      steps: [
        {
          id: 'client',
          label: '1. 실습 초기화 요청',
          metaphor: '장부를 처음 상태로 되돌려달라고 요청했어요.',
          status: 'ok',
          detail: 'POST /api/stage0/reset',
        },
        {
          id: 'server',
          label: '2. 서버 초기화 실행',
          metaphor: '초기화 담당 핸들러가 실행됐어요.',
          status: 'ok',
          detail: 'resetOrders()',
        },
        {
          id: 'database',
          label: '3. DB 테이블 리셋 + 기본 샘플 2건 적재',
          metaphor: '장부를 비우고 아메리카노·바닐라 라떼 기본 주문 2건만 남겨뒀어요.',
          status: 'ok',
          detail: `${sqlLog.sql} (${sqlLog.durationMs}ms)`,
        },
        {
          id: 'response',
          label: '4. 초기화 완료 (200 OK)',
          metaphor: '깨끗한 초기 상태로 돌아왔어요.',
          status: 'ok',
          detail: `200 OK · ${rows.length}건`,
        },
      ],
      tableSnapshot: rows,
    };

    return c.json({ ok: true, data: rows, trace }, 200);
  });

  return router;
}
