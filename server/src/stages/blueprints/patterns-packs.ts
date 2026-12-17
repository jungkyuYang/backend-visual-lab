import type {
  ArchitectureAndPatternsPack,
  ArchitectureStyleComparison,
  DomainId,
} from './types.js';

export const ARCHITECTURE_STYLE_MATRIX: ArchitectureStyleComparison[] = [
  {
    id: 'layered',
    name: 'Layered (3~4계층 모놀리스)',
    metaphor: '4명 직원이 역할만 나눈 1개 레스토랑 주방',
    teamAndScale: '팀 1~8명 · 초기 MVP · 빠른 출시',
    bestWhen: '도메인 규칙이 비교적 명확하고, 빠르게 만들어 시장 검증해야 하는 초기 서비스',
    avoidWhen: '외부 PG/API 교체나 복잡한 금융 규칙이 얽혀 DB 없이 단위 테스트하기 힘들 때',
    pros: '구조가 가장 직관적이고 학습 곡선이 낮아 개발 속도가 압도적으로 빠름',
    cons: '시간이 지나면 모든 서비스가 하나의 DB와 서로의 클래스를 참조해 스파게티가 되기 쉬움',
  },
  {
    id: 'modular-monolith',
    name: 'Modular Monolith (모듈러 모놀리스)',
    metaphor: '한 건물(푸드코트) 안에 한식·중식·일식 주방을 벽으로 격리',
    teamAndScale: '팀 5~30명 · 성장기 쇼핑몰/SaaS (대부분 회사의 진짜 정답!)',
    bestWhen: '배포는 단순하게 1개로 유지하되, 주문·결제·회원 경계를 깔끔히 나눠 미래 확장을 준비할 때',
    avoidWhen: '특정 기능(예: 이벤트)의 트래픽이 100배 튀어서 같은 프로세스 CPU를 통째로 잡아먹을 때',
    pros: 'MSA의 네트워크/분산 트랜잭션 고통 없이도 코드 경계와 유지보수성을 확보',
    cons: '모듈 간 직접 테이블 JOIN을 금지하는 팀 규율(ESLint/아키텍처 테스트)이 없으면 무너짐',
  },
  {
    id: 'hexagonal',
    name: 'Hexagonal / Clean (포트 & 어댑터)',
    metaphor: '220V 콘센트(Port)만 맞추면 어떤 가전(DB·PG)이든 자유 교체',
    teamAndScale: '결제·금융 코어 · 외부 연동이 잦은 핵심 도메인',
    bestWhen: 'PG사(토스/나이스/카카오)·DB가 바뀔 수 있고, 1원 오차 없는 순수 비즈니스 단위 테스트가 생명일 때',
    avoidWhen: '단순 조회/게시판 CRUD에 인터페이스·Mapper·DTO를 10개씩 만들어 보일러플레이트만 늘릴 때',
    pros: '핵심 로직이 HTTP·SQL·외부 PG로부터 100% 독립되어 테스트 속도와 변경 내성이 최강',
    cons: '파일 수와 추상화 계층이 많아 입문자에게 초반 진입 장벽이 높음',
  },
  {
    id: 'event-msa',
    name: 'Event-Driven MSA (분산 · 격벽)',
    metaphor: '매장이 아예 다른 건물에 있고 택배 컨베이어(Kafka)로 소통',
    teamAndScale: '팀 30명+ · MAU 수백만~천만 · 토스급 슈퍼앱',
    bestWhen: '도메인마다 트래픽 패턴·배포 주기가 완전히 다르고, 비핵심 장애가 핵심(송금)을 절대 못 건드려야 할 때',
    avoidWhen: '초기 스타트업이나 소규모 팀 — 분산 추적·Outbox·Saga·인프라 운영하다 제품 출시가 멈춤',
    pros: '장애 물리 격리(Bulkhead), 도메인별 독립 배포, 트래픽 폭주 구간만 핀포인트 스케일아웃 가능',
    cons: '네트워크 실패, 최종 일관성(Eventual Consistency), 분산 디버깅, DevOps 비용이 폭발적으로 증가',
  },
];

export const ARCHITECTURE_AND_PATTERNS_PACKS: Record<
  Exclude<DomainId, 'chat-sns' | 'booking'>,
  ArchitectureAndPatternsPack
> = {
  ecommerce: {
    recommendedStyleId: 'modular-monolith',
    recommendedReason:
      '쇼핑몰은 상품·주문·재고·결제·배송이 서로 강하게 맞물립니다. 처음부터 MSA로 쪼개면 주문 1건에 분산 트랜잭션 지옥이 열리므로, 배포는 1개(ACID 트랜잭션 활용)로 두고 내부 모듈 경계만 칼같이 나누는 Modular Monolith가 가장 뛰어납니다.',
    nextMigrationTrigger:
      '타임딜/검색 트래픽이 결제 서버 CPU까지 끌어내리거나 개발팀이 30명을 넘어 배포 충돌이 잦아질 때 "검색/상품 조회" 또는 "타임딜 대기열"부터 독립 서비스로 떼어냅니다.',
    styleComparisons: ARCHITECTURE_STYLE_MATRIX,
    designPatterns: [
      {
        id: 'eco-strategy',
        name: 'Strategy (전략) 패턴',
        category: '객체/코드 패턴',
        metaphor: '계산대 규칙 카드(정률 10% · 정액 5천원 · VIP 무료배송)를 갈아끼우기',
        whenToUse:
          '쿠폰·할인·배송비 계산처럼 조건 분기(if/else, switch)가 3가지 이상이고 앞으로 마케팅 이벤트마다 새 규칙이 계속 추가될 때',
        beforeAfter:
          'Before: 주문 서비스에 300줄짜리 거대 if/else → 새 쿠폰 추가할 때마다 기존 결제 버그 위험 | After: DiscountPolicy 인터페이스로 쿠폰별 파일 분리 → 기존 코드 수정 0줄(OCP 준수)',
        avoidWhen: '할인 규칙이 "고정 10% 1개"뿐인데 미리 전략 인터페이스와 팩토리 5개 파일을 만드는 경우',
        relatedStageId: 7,
      },
      {
        id: 'eco-state-machine',
        name: 'State Machine (상태 머신) 패턴',
        category: '객체/코드 패턴',
        metaphor: '지하철 노선도처럼 정해진 다음 역(PENDING → PAID → SHIPPING)으로만 이동',
        whenToUse:
          '주문/결제/환불 상태가 4개 이상이고, "이미 취소된 주문을 배송 완료로 바꾸는" 불법 상태 전이를 코드 레벨에서 원천 차단해야 할 때',
        beforeAfter:
          'Before: 여기저기서 order.status = "CANCELLED" 직접 대입 → 환불 누락·중복 배송 사고 | After: ALLOWED_TRANSITIONS 표를 통과하는 transitionTo() 메서드만 허용해 불법 상태 0%',
        avoidWhen: '단순 활성/비활성(boolean 2개 상태) 토글에만 거대한 상태 머신 라이브러리를 도입하는 경우',
        relatedStageId: 5,
      },
      {
        id: 'eco-cache-aside',
        name: 'Cache-Aside + Singleflight 패턴',
        category: '데이터/동시성 패턴',
        metaphor: '카운터 메모장(캐시) 먼저 보고, 없으면 대표 1명만 창고(DB) 다녀오기',
        whenToUse:
          '상품 상세·카테고리 목록처럼 읽기(95%)가 압도적이고, 인기 상품 캐시 만료 시 수천 명이 동시에 DB를 때릴 위험이 있을 때',
        beforeAfter:
          'Before: 매 조회마다 100만 행 DB 타격 or 만료 순간 1,000건 동시 DB 스탬피드 | After: Redis 먼저 조회 + 미스 시 Singleflight로 DB 조회 정확히 1회로 압축',
        avoidWhen: '실시간 재고 수량이나 잔액처럼 0.1초라도 옛날 값을 보여주면 큰일 나는 데이터에 일반 캐시를 씌울 때',
        relatedStageId: 6,
      },
      {
        id: 'eco-repository-di',
        name: 'Repository + Dependency Injection (DI) 패턴',
        category: '객체/코드 패턴',
        metaphor: '가게 레시피(Service)와 창고(SQLite/Postgres)를 소켓으로 분리',
        whenToUse:
          '주문/쿠폰 규칙을 DB 서버 없이도 0.01초 만에 단위 테스트하고, 추후 SQLite → PostgreSQL 전환이나 PG 목킹이 필요할 때',
        beforeAfter:
          'Before: 라우터 안에 SQL과 비즈니스 규칙이 섞여 테스트가 느리고 깨지기 쉬움 | After: Repository 인터페이스 뒤에 DB를 숨겨 메모리 테스트와 실DB 전환이 자유로움',
        avoidWhen: '단순 어드민 통계 쿼리(리포트 1회성 SELECT)에 불필요하게 도메인 엔티티·Repository를 겹겹이 감싸는 경우',
        relatedStageId: 7,
      },
    ],
  },

  payment: {
    recommendedStyleId: 'hexagonal',
    recommendedReason:
      '결제·송금은 외부 PG사(토스/나이스/카카오), 은행망, DB, 웹훅이 수시로 바뀌거나 장애가 나지만 "1원 오차 없는 원장·정산 규칙"은 절대 흔들리면 안 됩니다. 핵심 도메인을 외부로부터 완전히 격리하는 Hexagonal (Port & Adapter) + 4-Layer DI가 최선입니다.',
    nextMigrationTrigger:
      '초당 거래량이 수천 건을 넘어 정산 배치·FDS(이상거래 탐지)·알림이 원장 DB 자원을 경쟁하기 시작하면 원장 코어만 남기고 FDS·알림을 Event-Driven으로 분리합니다.',
    styleComparisons: ARCHITECTURE_STYLE_MATRIX,
    designPatterns: [
      {
        id: 'pay-adapter',
        name: 'Port & Adapter (어댑터) 패턴',
        category: '객체/코드 패턴',
        metaphor: '해외 여행 멀티 어댑터 — 110V(토스PG)든 220V(나이스PG)든 내 충전기(결제 코어)는 그대로',
        whenToUse:
          '외부 PG사·은행 API가 2곳 이상이거나 장애 시 보조 PG로 우회(멀티 PG)해야 할 때',
        beforeAfter:
          'Before: 결제 서비스 곳곳에 특정 PG사 JSON 필드명이 박혀 교체 시 전체 재개발 | After: PaymentGatewayPort 인터페이스에 PG별 어댑터만 꽂아 코어 코드 0줄 수정',
        avoidWhen: '외부 연동이 아예 없는 순수 내부 기능에 쓸데없이 어댑터 계층을 중복 생성하는 경우',
        relatedStageId: 7,
      },
      {
        id: 'pay-idempotency',
        name: 'Idempotency Key + In-Flight Lock 패턴',
        category: '데이터/동시성 패턴',
        metaphor: '이미 찍힌 도장 번호표는 다시 처리하지 않고 저장된 영수증만 복사해주기',
        whenToUse:
          '송금·결제·포인트 차감처럼 네트워크 타임아웃 재시도 시 2번 실행되면 치명적인 금전 손실이 나는 모든 쓰기 API',
        beforeAfter:
          'Before: 지하철 결제 연타 3회 → 150,000원 삼중 청구 | After: 최초 1건만 201 승인, 나머지 2건은 저장된 응답 200 Replay 반환',
        avoidWhen: '단순 조회(GET)나 이미 자연적으로 멱등한 상태 덮어쓰기(예: 프로필 닉네임 변경)에 과도한 멱등키 테이블을 붙이는 경우',
        relatedStageId: 5,
      },
      {
        id: 'pay-double-entry',
        name: 'Append-Only Double-Entry Ledger (복식부기 원장) 패턴',
        category: '데이터/동시성 패턴',
        metaphor: '지우개 금지! 무조건 볼펜으로 출금(-)·입금(+) 2줄을 쌍으로 적는 은행 장부',
        whenToUse:
          '송금·충전·환불·수수료 정산처럼 돈의 흐름을 1원 단위까지 사후 추적하고 감사를 통과해야 하는 모든 금융 시스템',
        beforeAfter:
          'Before: balance = balance - 10000 덮어쓰기 → 잔액 불일치 시 원인 영구 미궁 | After: 모든 이동이 불변 로그(합=0)로 남아 언제든 과거 임의 시점 잔액 재검산 가능',
        avoidWhen: '단순 게임 조회수·좋아요 카운터처럼 감사 이력이 전혀 필요 없는 숫자에 복식부기 테이블을 쓰는 경우',
        relatedStageId: 4,
      },
      {
        id: 'pay-circuit-breaker',
        name: 'Circuit Breaker (서킷 브레이커 / 두꺼비집) 패턴',
        category: '분산/복원력 패턴',
        metaphor: '누전 나면 두꺼비집을 딱 내려 집 전체 화재를 막는 차단기',
        whenToUse:
          '외부 카드사/은행 API가 5초씩 지연되거나 연속 에러를 낼 때, 내 서버 스레드·DB 커넥션이 같이 말라죽는 것을 막아야 할 때',
        beforeAfter:
          'Before: 죽은 PG사에 매 요청 30초씩 매달리다 우리 서버 전체 다운 | After: 에러율 임계치 초과 시 차단기 OPEN → 0.001초 만에 빠른 실패 또는 보조 PG 자동 우회',
        avoidWhen: '외부 네트워크 호출이 없는 로컬 DB 단순 호출에 서킷 브레이커를 붙여 정상 복구를 오히려 늦추는 경우',
        relatedStageId: 6,
      },
    ],
  },

  minigame: {
    recommendedStyleId: 'layered',
    recommendedReason:
      '간단한 웹 게임·미니게임은 0.05초의 초저지연 반응 속도와 빠른 콘텐츠 실험이 핵심입니다. 무거운 추상화 계층을 겹겹이 쌓기보다 **가벼운 Layered + 인메모리 룸 엔진(WebSocket)**으로 시작하고, 무거운 AI 연산과 랭킹만 Worker/Redis로 떼어내는 것이 최적입니다.',
    nextMigrationTrigger:
      '동시 접속 1만 명을 넘어 매칭·상점(결제)·길드·채팅이 함께 커지면 "실시간 게임 룸 서버"와 "로비/상점 API 서버"를 물리적으로 분리합니다.',
    styleComparisons: ARCHITECTURE_STYLE_MATRIX,
    designPatterns: [
      {
        id: 'game-authoritative',
        name: 'Server-Authoritative Command (서버 권위 명령) 패턴',
        category: '객체/코드 패턴',
        metaphor: '선수는 "점프 눌렀어요"만 보내고, 점수·승패 판정은 심판(서버)만 내린다',
        whenToUse:
          '랭킹 경쟁이나 보상이 걸려 있어서 브라우저 F12 콘솔 점수 조작·스피드핵 치트를 반드시 막아야 할 때',
        beforeAfter:
          'Before: 클라이언트가 { score: 999999 } 전송 → 1분 만에 랭킹판 해킹 | After: 클라이언트는 입력·세션 로그만 보내고 서버가 경과시간·규칙을 검수해 점수 확정',
        avoidWhen: '랭킹도 보상도 없는 1인 오프라인 연습 모드에 매 프레임 서버 왕복 검증을 강제해 조작감만 떨어뜨리는 경우',
        relatedStageId: 2,
      },
      {
        id: 'game-pubsub',
        name: 'Observer / Pub-Sub (발행-구독) 패턴',
        category: '분산/복원력 패턴',
        metaphor: '방 안 확성기 방송 — 1명이 움직이면 같은 방 구독자 전원에게 즉시 전파',
        whenToUse:
          '1:1 대전, 실시간 채팅, 멀티플레이 방에서 한 플레이어의 이벤트를 다른 플레이어(또는 다른 서버 노드의 유저)에게 실시간 전달할 때',
        beforeAfter:
          'Before: 유저들이 매 0.5초마다 HTTP 폴링으로 서버 폭격 | After: 방 채널 구독(Subscribe) 후 이벤트 발생 시에만 WebSocket/Redis Pub-Sub으로 즉시 푸시',
        avoidWhen: '비동기 턴제/솔로 퍼즐 게임처럼 실시간 동기화가 필요 없는 곳에 상시 소켓과 Pub/Sub을 깔아 서버 비용만 늘리는 경우',
        relatedStageId: 6,
      },
      {
        id: 'game-write-behind',
        name: 'In-Memory State + Write-Behind (종료 시 일괄 저장) 패턴',
        category: '데이터/동시성 패턴',
        metaphor: '경기 중 점수는 칠판(RAM)에 빠르게 쓰고, 경기 끝난 뒤 트로피 장부(DB)에 딱 1번 기록',
        whenToUse:
          '초당 10~60회 상태가 바뀌는 실시간 게임에서 매 프레임 DB 쓰기를 하면 디스크 I/O로 서버가 즉시 사망할 때',
        beforeAfter:
          'Before: 코인 1개 먹을 때마다 SQL UPDATE → 동시 50명에 DB 락 경합 사망 | After: 메모리에서 0.1ms 처리 후 게임 종료 시 최종 결과만 DB 1회 저장',
        avoidWhen: '현금 결제·유료 재화 차감처럼 서버가 갑자기 꺼져도 절대 날아가면 안 되는 트랜잭션에 메모리 지연 저장을 쓰는 경우',
        relatedStageId: 6,
      },
      {
        id: 'game-strategy-ai',
        name: 'Strategy + Worker Pool 패턴',
        category: '객체/코드 패턴',
        metaphor: '초급·중급·고급 AI 두뇌 칩을 갈아끼우고, 무거운 계산은 보조 셰프(Worker)에게 위임',
        whenToUse:
          'AI 봇 난이도별 알고리즘이나 게임 모드별 점수 계산을 깔끔히 교체하고, CPU 연산 때문에 메인 Event Loop 핑이 튀는 걸 막을 때',
        beforeAfter:
          'Before: 메인 스레드에서 AI 탐색 루프 실행 → 전체 방 0.5초 렉 | After: 전략별 AI 로직 분리 + Worker Thread로 CPU 격리해 핑 20ms 유지',
        avoidWhen: '0.1ms 만에 끝나는 단순 난수 이동에 Worker 스레드 통신 직렬화 오버헤드를 붙이는 경우',
        relatedStageId: 1,
      },
    ],
  },

  'toss-scale': {
    recommendedStyleId: 'event-msa',
    recommendedReason:
      '1,000만 유저 슈퍼앱에서는 "절대 죽으면 안 되는 송금 코어"와 "푸시 직후 100배 폭주하는 행운퀴즈/마케팅"의 생존 요구사항이 정반대입니다. 서비스·DB·커넥션 풀을 물리 분리하고 Kafka로 연결하는 Event-Driven MSA (+ 코어 내부 Hexagonal)가 정답입니다.',
    nextMigrationTrigger:
      '반대로, 아직 팀이 작고 초기 핀테크라면 바로 MSA로 가지 말고 "Modular Monolith(4-Layer DI)"로 시작해 도메인 경계만 먼저 고정한 뒤 트래픽 폭주 도메인부터 떼어내는 Strangler Fig 전략을 씁니다.',
    styleComparisons: ARCHITECTURE_STYLE_MATRIX,
    designPatterns: [
      {
        id: 'toss-bulkhead',
        name: 'Bulkhead (격벽 / 선박 침수 방어) 패턴',
        category: '분산/복원력 패턴',
        metaphor: '배 바닥을 여러 칸막이로 막아 1칸에 구멍이 나도 배 전체가 가라앉지 않게 보호',
        whenToUse:
          '핵심 도메인(송금·결제)과 비핵심 도메인(퀴즈·추천·마케팅)이 공존해 비핵심 장애가 핵심으로 번지는 연쇄 장애를 0%로 막아야 할 때',
        beforeAfter:
          'Before: 퀴즈 DB 느려짐 → 공용 커넥션 풀 고갈 → 송금까지 동반 마비 | After: 서버·DB·커넥션 풀 물리 격리 + 퀴즈만 우아하게 차단해 송금 100% 생존',
        avoidWhen: '기능이 2~3개뿐인 소규모 앱에서 모든 API마다 DB와 서버를 따로 띄워 비용과 운영 지옥을 자초하는 경우',
        relatedStageId: 7,
      },
      {
        id: 'toss-outbox',
        name: 'Transactional Outbox + Idempotent Consumer 패턴',
        category: '분산/복원력 패턴',
        metaphor: '금고에 송금 기록+발송할 편지를 같이 넣고, 받는 쪽은 편지 번호로 중복 수령 차단',
        whenToUse:
          '송금 DB 저장과 동시에 포인트·알림·FDS 등 다른 MSA 서비스로 이벤트를 유실·중복 없이 전달해야 할 때',
        beforeAfter:
          'Before: DB 커밋 후 kafka.send() 직전 크래시 → 포인트 영구 증발 | After: Outbox 동시 커밋(유실 0%) + SKIP LOCKED 릴레이 + Consumer PK 멱등성(중복 0%)',
        avoidWhen: '단일 DB 모놀리스 안에서 한 트랜잭션으로 끝낼 수 있는 작업에 굳이 Outbox+Kafka를 붙여 지연만 늘리는 경우',
        relatedStageId: 5,
      },
      {
        id: 'toss-saga',
        name: 'Saga (보상 트랜잭션) 패턴',
        category: '분산/복원력 패턴',
        metaphor: '비행기 예약 후 호텔이 만실이면, 앞서 잡은 비행기를 "취소 요청"으로 되돌리기',
        whenToUse:
          '서로 다른 DB를 가진 여러 서비스(예: 출금 → 포인트 차감 → 외부 은행 송금)가 순차 실행될 때, 중간 실패 시 이전 단계를 안전하게 원복해야 할 때',
        beforeAfter:
          'Before: 2PC 분산 락으로 전체 DB를 묶어 성능 마비 | After: 각 서비스는 자기 로컬 트랜잭션만 빠르게 끝내고, 실패 이벤트 발생 시 보상(환불/취소) 트랜잭션 실행',
        avoidWhen: '같은 RDBMS 안에 있는 테이블 2~3개를 묶는 작업 — 거기선 Saga가 아니라 일반 DB ACID 트랜잭션(BEGIN/COMMIT)이 100배 낫습니다.',
        relatedStageId: 4,
      },
      {
        id: 'toss-cqrs',
        name: 'CQRS (명령·조회 모델 분리) 패턴',
        category: '데이터/동시성 패턴',
        metaphor: '입출금 창구(Primary DB)와 전광판 안내 데스크(Read Replica + Redis)를 완전 분리',
        whenToUse:
          '홈 화면 잔액·거래내역 조회(초당 10만)와 실제 송금 쓰기의 부하 비율·데이터 형태가 극단적으로 다를 때',
        beforeAfter:
          'Before: 복잡한 통계/내역 조회 쿼리가 송금 Primary DB 락을 방해 | After: 쓰기는 엄격한 ACID Primary, 조회는 최적화된 Read Replica·캐시로 분리해 상호 간섭 0%',
        avoidWhen: '조회와 쓰기 모델이 거의 똑같은 일반 CRUD 앱에 CQRS를 도입해 동기화 버그와 코드량만 2배로 키우는 경우',
        relatedStageId: 3,
      },
    ],
  },
};
