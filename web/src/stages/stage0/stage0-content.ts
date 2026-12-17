export interface StageRoadmapItem {
  id: number;
  title: string;
  metaphor: string;
  concepts: string;
  status: 'live' | 'planned';
}

export const STAGE_ROADMAP: StageRoadmapItem[] = [
  {
    id: 0,
    title: 'HTTP · 서버 · DB의 첫 여행',
    metaphor: '식당 주문과 주방 장부',
    concepts: 'IP/Port · REST · 상태코드 · SQLite',
    status: 'live',
  },
  {
    id: 1,
    title: 'CORS와 1인 주방 Event Loop',
    metaphor: '출입 명부 & 싱글 스레드 셰프',
    concepts: 'Preflight · 비동기 I/O · 블로킹 장애',
    status: 'live',
  },
  {
    id: 2,
    title: '로그인 유지와 토큰 동시 갱신',
    metaphor: '놀이공원 팔찌 vs 도장 티켓',
    concepts: 'Session · JWT · Refresh Race Condition',
    status: 'live',
  },
  {
    id: 3,
    title: '10만 행 DB와 인덱스의 마법',
    metaphor: '목차 없는 책 vs 목차 있는 책',
    concepts: 'Full Scan · B-Tree Index · EXPLAIN',
    status: 'live',
  },
  {
    id: 4,
    title: '동시 출금과 트랜잭션 락',
    metaphor: 'ATM 2대에서 동시에 출금하기',
    concepts: 'ACID · Lost Update · 낙관적/비관적 락',
    status: 'live',
  },
  {
    id: 5,
    title: '중복 결제를 막는 멱등성',
    metaphor: '엘리베이터 버튼 & 주문 번호표',
    concepts: 'Idempotency-Key · 타임아웃 · Outbox',
    status: 'live',
  },
  {
    id: 6,
    title: '캐시 폭주와 서버 2대 확장',
    metaphor: '냉동창고(DB) vs 카운터 메모장',
    concepts: 'Cache Stampede · Rate Limit · Pub/Sub',
    status: 'live',
  },
  {
    id: 7,
    title: '계층 분리(4-Layer)와 DI',
    metaphor: '1인 분식집 vs 4계층 레스토랑',
    concepts: 'Middleware · Controller · Service · Repository · DI',
    status: 'live',
  },
];

export interface AnatomyMapping {
  id: string;
  tag: string;
  title: string;
  explanation: string;
  highlightLines: number[];
}

export const STAGE0_CODE_LINES: string[] = [
  "router.post('/orders', async (c) => {",
  '  const body = await c.req.json();',
  '  const menu = typeof body.menu === "string" ? body.menu.trim() : "";',
  '  const quantity = Number(body.quantity);',
  '',
  '  if (menu.length === 0 || !Number.isInteger(quantity) || quantity < 1) {',
  '    return c.json({ ok: false, error: "잘못된 주문입니다." }, 400);',
  '  }',
  '',
  '  const sql = "INSERT INTO orders (menu, quantity, customer, created_at) VALUES (?, ?, ?, ?)";',
  '  const result = db.prepare(sql).run(menu, quantity, customer, createdAt);',
  '',
  '  return c.json({ ok: true, data: { id: Number(result.lastInsertRowid), menu, quantity } }, 201);',
  '});',
];

export const STAGE0_ANATOMY: AnatomyMapping[] = [
  {
    id: 'route',
    tag: '주문 접수 창구 (HTTP Method + Path)',
    title: '손님이 "POST /orders" 창구로 주문서를 넣는다',
    explanation:
      '서버는 주소(/orders)와 동작(GET=조회, POST=생성, DELETE=삭제)을 조합해 어떤 담당 함수를 실행할지 결정합니다. JSON으로 온 주문서를 꺼내 읽는 곳이 바로 이 부분입니다.',
    highlightLines: [1, 2, 3, 4],
  },
  {
    id: 'validate',
    tag: '주방 검수 (Backend Validation → 400)',
    title: '엉터리 주문서는 창고(DB)에 가기 전에 막는다',
    explanation:
      '브라우저 화면에서 입력을 막아도, 누군가 curl이나 개발자 도구로 서버에 직접 이상한 값을 보낼 수 있습니다. 그래서 백엔드가 마지막 방어선으로 검사하고 400 Bad Request를 돌려줍니다.',
    highlightLines: [6, 7, 8],
  },
  {
    id: 'sql',
    tag: '장부 영구 기록 (Parameterized SQLite)',
    title: '물음표(?) 자리에 값을 안전하게 끼워 DB 파일에 저장한다',
    explanation:
      '문자열을 직접 이어 붙이지 않고 "?" 플레이스홀더(Parameterized Query)를 쓰면, SQL 명령어가 섞인 해킹 입력이 들어와도 단순 글자로만 저장되어 테이블이 파괴되지 않습니다.',
    highlightLines: [10, 11],
  },
  {
    id: 'response',
    tag: '영수증 반환 (201 Created + JSON)',
    title: '방금 생긴 고유 번호(ID)를 담아 손님에게 돌려준다',
    explanation:
      '단순 조회 성공은 200 OK, 새 데이터가 만들어졌을 때는 201 Created를 씁니다. DB가 자동으로 붙여준 주문 번호(lastInsertRowid)를 JSON으로 돌려줘야 프론트엔드가 화면을 즉시 갱신할 수 있습니다.',
    highlightLines: [13],
  },
];

export const STAGE0_CHECKPOINTS = [
  {
    title: '왜 프론트에서 검사했는데 백엔드에서도 또 검사하나요?',
    body: '프론트엔드 코드는 사용자 브라우저에서 돌아가므로 누구나 개발자 도구나 curl로 우회할 수 있습니다. 백엔드 검증은 DB 오염을 막는 절대 방어선입니다.',
  },
  {
    title: '왜 변수(배열)가 아니라 SQLite 파일에 저장하나요?',
    body: '서버 코드의 const orders = [] 메모리는 서버를 재시작하는 순간 0개가 됩니다. DB 파일에 기록해야 서버가 재부팅돼도 주문 기록이 사라지지 않습니다.',
  },
  {
    title: '왜 HTTP 상태코드(200/201/400/404)를 굳이 구분하나요?',
    body: '상태코드만 봐도 "요청자 실수(4xx)"인지 "서버 장애(5xx)"인지, "새로 생성됨(201)"인지 즉시 구분할 수 있어 프론트 에러 처리·모니터링·알람의 기준이 됩니다.',
  },
];
