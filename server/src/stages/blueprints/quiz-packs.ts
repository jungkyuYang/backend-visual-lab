import type { ArchitectQuizQuestion, DomainId } from './types.js';

export const ARCHITECT_QUIZ_PACKS: Record<DomainId, ArchitectQuizQuestion[]> = {
  ecommerce: [
    {
      id: 'q-eco-1',
      scenario: '쇼핑몰 DB CPU가 95%인데 앱 서버 CPU는 15%입니다. 지금 1순위로 해야 할 일은?',
      options: [
        '앱 서버를 2대에서 10대로 즉시 Scale-Out한다',
        'EXPLAIN으로 슬로우 쿼리 인덱스를 잡고 인기 상품 Redis 캐시·Read Replica를 검토한다',
        'SQLite/PostgreSQL을 버리고 MongoDB로 마이그레이션한다',
      ],
      correctIndex: 1,
      explanation:
        '병목이 DB에 있을 때 앱 서버만 늘리면 DB 커넥션만 폭증해 오히려 더 빨리 죽습니다. 인덱스 → 캐시(Singleflight) → Read Replica 순서가 정석입니다.',
    },
    {
      id: 'q-eco-2',
      scenario: '한정판 운동화 재고가 1개 남았을 때 2명이 동시에 결제 버튼을 눌렀습니다. 초과 판매(-1개)를 막는 가장 정확한 SQL은?',
      options: [
        'SELECT stock 조회 후 JS에서 if (stock > 0) 체크 뒤 UPDATE stock = stock - 1',
        'UPDATE products SET stock = stock - 1 WHERE id = ? AND stock >= 1 (단일 원자 쿼리)',
        '프론트엔드 버튼을 클릭 후 disabled 처리만 한다',
      ],
      correctIndex: 1,
      explanation:
        '읽기와 쓰기를 두 줄로 나누면 0.001초 사이에 둘 다 통과합니다. 조건 검사와 차감을 DB의 단일 원자 UPDATE로 묶고 CHECK(stock >= 0) 제약까지 걸어야 안전합니다.',
    },
    {
      id: 'q-eco-3',
      scenario: '내일 운동화 가격을 50,000원에서 60,000원으로 올렸습니다. 어제 산 고객의 주문 영수증이 60,000원으로 바뀌지 않으려면?',
      options: [
        'order_items 테이블에 구매 당시 가격(unit_price_snap)을 복사 저장해둔다',
        'products 테이블에서 가격을 직접 수정하지 말고 항상 새 상품으로만 등록한다',
        '프론트엔드 로컬스토리지에 영수증을 저장한다',
      ],
      correctIndex: 0,
      explanation:
        '주문 항목(order_items)은 "당시 거래 사실의 스냅샷"이므로 구매 시점 단가를 반드시 별도 컬럼에 복사 저장해야 과거 정산·환불이 안 틀어집니다.',
    },
  ],

  payment: [
    {
      id: 'q-pay-1',
      scenario: '지하철에서 고객이 50,000원 결제 버튼을 눌렀는데 타임아웃이 나서 앱이 3번 자동 재시도했습니다. 150,000원 중복 청구를 막으려면?',
      options: [
        '결제 API를 GET 요청으로 바꾼다',
        '요청마다 고유 Idempotency-Key 헤더를 붙여 최초 1건만 실행하고 재시도는 저장된 응답을 200 Replay 한다',
        '서버에서 같은 금액 결제를 5분간 전부 차단한다',
      ],
      correctIndex: 1,
      explanation:
        '같은 금액이라도 고객이 실제로 2번 살 수 있으므로 금액 차단은 오답입니다. 결제 의도 1건당 고유 UUID 멱등키를 붙여 정확히 1회만 승인하고 응답을 리플레이합니다.',
    },
    {
      id: 'q-pay-2',
      scenario: '외부 카드사 PG API가 갑자기 5초씩 느려졌습니다. DB 트랜잭션(BEGIN...COMMIT) 안에서 외부 PG HTTP 요청을 호출하면 벌어지는 일은?',
      options: [
        'DB가 알아서 외부 HTTP 요청을 캐싱해 빨라진다',
        'DB 행 락과 커넥션을 5초씩 쥔 채 쌓여서 결제와 무관한 로그인·조회까지 서버 전체가 마비된다',
        '트랜잭션이 자동으로 롤백되어 아무 문제 없다',
      ],
      correctIndex: 1,
      explanation:
        '외부 네트워크 호출은 절대 DB 트랜잭션 안에 넣으면 안 됩니다. PENDING 선저장 → 트랜잭션 밖에서 PG 호출(타임아웃+서킷브레이커) → 결과 확정으로 경계를 분리합니다.',
    },
    {
      id: 'q-pay-3',
      scenario: '금융 원장(ledger_entries)에서 환불이 발생했을 때 올바른 처리 방식은?',
      options: [
        '기존 결제 행을 DELETE로 깔끔하게 지운다',
        '기존 행은 절대 지우지 않고 반대 부호(+, -)의 환불 분개 행을 새로 INSERT한다 (Append-Only)',
        'accounts 테이블의 balance 컬럼만 FLOAT로 덮어쓴다',
      ],
      correctIndex: 1,
      explanation:
        '원장은 볼펜으로만 적는 불변 장부(Append-Only)여야 세무·정산 감사를 통과하고 1원 오차를 역추적할 수 있습니다.',
    },
  ],

  minigame: [
    {
      id: 'q-game-1',
      scenario: '웹 게임 출시 10분 만에 브라우저 개발자도구로 `POST /score { score: 9999999 }`를 보낸 해커가 1등을 차지했습니다. 근본 해결책은?',
      options: [
        'JavaScript 코드를 난독화해서 해커가 못 읽게 한다',
        '게임 시작 시 서버 세션 토큰·시각을 기록하고, 종료 시 경과시간·최대 가능 점수·입력 로그를 서버가 직접 검증한다',
        '점수 API URL 이름을 비밀 문자열로 바꾼다',
      ],
      correctIndex: 1,
      explanation:
        '클라이언트 코드는 난독화해도 패킷을 뜯어볼 수 있습니다. "클라이언트는 절대 믿지 않는다(Server-Authoritative)" 원칙으로 서버가 세션과 규칙을 검수해야 합니다.',
    },
    {
      id: 'q-game-2',
      scenario: '실시간 대전 게임에서 캐릭터가 초당 30회 움직일 때마다 PostgreSQL에 UPDATE를 날렸더니 유저 50명에 서버가 뻗었습니다. 정답은?',
      options: [
        '진행 중 좌표·상태는 서버 인메모리/Redis에서 처리하고, DB에는 게임 종료 시 최종 결과만 1회 저장한다',
        'PostgreSQL을 10대로 늘린다',
        '움직임을 10초에 1번만 허용한다',
      ],
      correctIndex: 0,
      explanation:
        '초당 수십 회 바뀌는 휘발성 상태는 메모리(RAM)가 담당하고, 디스크 DB는 "날아가면 안 되는 최종 전적·최고점"만 1회 저장하는 Write-Behind 구조가 정석입니다.',
    },
    {
      id: 'q-game-3',
      scenario: '실시간 1:1 WebSocket 대전 게임을 운영 환경 0에서 빠르게 배포하려 합니다. 주의해야 할 인프라 선택은?',
      options: [
        '요청당 10초 제한인 Serverless 함수(Vercel Functions 등)에 WebSocket 대전 서버를 올린다',
        '상시 프로세스와 WebSocket 연결을 유지할 수 있는 컨테이너 PaaS(Fly.io/Railway/ECS)를 선택하고 Graceful Draining을 적용한다',
        '로컬 PC를 24시간 켜둔다',
      ],
      correctIndex: 1,
      explanation:
        'Serverless 함수는 상시 소켓 연결을 유지할 수 없습니다. WebSocket 게임은 상시 실행 컨테이너와 경기 중인 방을 끊지 않는 Graceful Shutdown 배포가 필수입니다.',
    },
  ],

  'toss-scale': [
    {
      id: 'q-toss-1',
      scenario: '행운퀴즈 이벤트 서버에 트래픽이 몰려 DB가 느려졌는데, 전혀 관계없는 "핵심 송금"까지 같이 먹통이 되었습니다. 무엇이 빠졌나요?',
      options: [
        '행운퀴즈와 송금이 같은 DB·커넥션 풀을 공유하고 있다 → Bulkhead(물리 격리) + 서킷 브레이커가 필요하다',
        '프론트엔드 React 버전이 낮아서 그렇다',
        'HTTPS 인증서가 만료되어서 그렇다',
      ],
      correctIndex: 0,
      explanation:
        '연쇄 장애(Cascading Failure)의 전형입니다. 배의 격벽(Bulkhead)처럼 핵심 송금과 비핵심 이벤트의 서버·DB·커넥션 풀을 물리 분리해야 송금이 100% 살아남습니다.',
    },
    {
      id: 'q-toss-2',
      scenario: '송금 DB에 COMMIT 직후 코드로 `kafka.send()`를 호출했는데, 그 0.005초 사이에 서버가 죽어 포인트 적립 이벤트가 영구 유실되었습니다. 해결 패턴은?',
      options: [
        'try/catch로 콘솔 로그만 찍는다',
        '송금 원장과 outbox_events 테이블을 같은 DB 트랜잭션에 함께 커밋하고, 릴레이 워커가 발행한다 (Transactional Outbox)',
        'DB 저장 전에 Kafka를 먼저 보낸다',
      ],
      correctIndex: 1,
      explanation:
        'DB 저장과 외부 브로커 전송을 분리(Dual Write)하면 언제든 불일치가 생깁니다. Outbox를 같은 ACID 트랜잭션에 묶고, 소비자 쪽엔 멱등키(ON CONFLICT DO NOTHING)를 둡니다.',
    },
    {
      id: 'q-toss-3',
      scenario: '1,000만 명에게 푸시 알림을 쏘는 순간 인기 이벤트 캐시가 만료되어 5만 명이 동시에 DB를 때렸습니다. 1차 방어 조합은?',
      options: [
        '푸시 분할 발송(Throttling) + Edge Rate Limit + Redis Singleflight(대표 1명만 DB 조회) + TTL 랜덤 지터',
        '캐시 TTL을 1초로 줄인다',
        'DB 인덱스를 전부 삭제한다',
      ],
      correctIndex: 0,
      explanation:
        '푸시 자체를 몇 분에 나눠 보내 입구 충격을 줄이고, Singleflight와 랜덤 지터로 동시 캐시 만료(Cache Stampede) 시 DB 타격을 정확히 1회로 압축합니다.',
    },
  ],

  'chat-sns': [
    {
      id: 'q-chat-1',
      scenario: 'SNS 피드 무한스크롤에서 `ORDER BY id DESC LIMIT 20 OFFSET 100000`을 썼더니 스크롤이 내려갈수록 3초씩 느려지고 글이 중복 노출됩니다. 해결책은?',
      options: [
        'Cursor-Based Pagination (`WHERE id < :last_seen_id ORDER BY id DESC LIMIT 20`)으로 바꾼다',
        'LIMIT를 2000으로 늘린다',
        'DB 캐시를 끈다',
      ],
      correctIndex: 0,
      explanation:
        'OFFSET 100000은 앞의 10만 행을 전부 읽고 버립니다. 게다가 중간에 새 글이 올라오면 행이 밀려 중복 노출됩니다. 인덱스 끝에서 바로 점프하는 Cursor(Keyset) 페이징이 정석입니다.',
    },
    {
      id: 'q-chat-2',
      scenario: '팔로워 1,000만 명인 연예인이 글을 올릴 때 팔로워 1,000만 명의 타임라인 테이블에 전부 복사(Fan-out on Write)하면 무슨 일이 벌어질까요?',
      options: [
        '글 1개 올릴 때마다 1,000만 건 쓰기 폭탄(Celebrity Problem)으로 전체 서비스가 마비된다 → 인플루언서만 조회 시 합치는 하이브리드 Fan-out을 쓴다',
        '읽기가 빨라지니 무조건 좋다',
        '이미지 용량만 줄이면 괜찮다',
      ],
      correctIndex: 0,
      explanation:
        '일반 유저(팔로워 수백 명)는 작성 시 미리 배달(Fan-out on Write), 팔로워 수만 명 이상 셀럽은 조회 시 실시간 합치기(Fan-out on Read)를 섞는 하이브리드가 인스타·트위터의 정답입니다.',
    },
    {
      id: 'q-chat-3',
      scenario: '채팅 서버가 3대로 Scale-Out되었습니다. 1번 서버에 붙은 A가 메시지를 보냈을 때 3번 서버에 붙은 B에게 실시간으로 전달하려면?',
      options: [
        'B가 새로고침(F5)을 누르게 안내한다',
        'Redis Pub/Sub 또는 메시지 브로커로 채팅방 채널을 브로드캐스트해 3번 서버가 B의 WebSocket으로 밀어준다',
        '3번 서버를 끄고 항상 1대만 쓴다',
      ],
      correctIndex: 1,
      explanation:
        '서버 메모리에 열린 WebSocket 연결은 다른 서버에서 직접 접근할 수 없습니다. Redis Pub/Sub(또는 Kafka)을 중앙 우체국으로 두어 멀티 서버 간 실시간 메시지를 전달합니다.',
    },
  ],

  booking: [
    {
      id: 'q-book-1',
      scenario: '아이유 콘서트 VIP A-1 좌석을 500명이 동시에 클릭했습니다. 절대 두 사람에게 같은 좌석이 발권되지 않게 막는 최후의 보루는?',
      options: [
        '프론트엔드 좌석 색깔을 회색으로 바꾼다',
        'DB에 UNIQUE(event_id, seat_no) 제약조건 + Redis 분산 락/조건부 UPDATE로 딱 1명만 선점(HOLD) 성공하게 만든다',
        '랜덤 sleep(100ms)을 넣어 요청을 흩뿌린다',
      ],
      correctIndex: 1,
      explanation:
        '애플리케이션 캐시 락이 흔들려도 DB의 UNIQUE(event_id, seat_no) 제약조건이 물리적으로 중복 발권을 0%로 막는 최후의 방어선입니다.',
    },
    {
      id: 'q-book-2',
      scenario: '유저가 좌석을 선점(HOLD)해놓고 결제창을 닫아버렸습니다. 그 좌석이 영원히 매진 상태로 잠기지 않게 하려면?',
      options: [
        '관리자가 매일 밤 수동으로 좌석을 풀어준다',
        '좌석 선점에 5분 만료 시각(hold_expires_at / Redis TTL)을 걸고, 시간 내 미결제 시 만료 스케줄러·조건부 재선점으로 자동 회수한다',
        '결제창을 못 닫게 브라우저 alert를 띄운다',
      ],
      correctIndex: 1,
      explanation:
        '예약·티켓팅의 핵심은 "임시 선점(HOLD) → 5분 내 결제 확정(CONFIRMED) → 미결제 시 자동 해제(EXPIRED)" 상태 머신입니다.',
    },
    {
      id: 'q-book-3',
      scenario: '티켓 오픈 8시 정각에 20만 명이 동시에 접속합니다. 서버와 DB가 1초 만에 뻗지 않고 공정하게 순서대로 입장시키려면?',
      options: [
        '모든 20만 요청을 곧바로 DB 좌석 조회 API로 흘려보낸다',
        '앞단에 가상 대기열(Virtual Waiting Room · Redis ZSET 순번)을 두어 DB가 감당 가능한 초당 N명씩만 입장 토큰을 발급한다',
        'DB 커넥션 풀을 20만 개로 늘린다',
      ],
      correctIndex: 1,
      explanation:
        'DB 커넥션은 수백 개가 한계입니다. 앞단 가상 대기열에서 번호표를 뽑아주고 초당 처리 가능한 인원만 통과시키는 것이 인터파크·멜론티켓의 핵심 패턴입니다.',
    },
  ],
};
