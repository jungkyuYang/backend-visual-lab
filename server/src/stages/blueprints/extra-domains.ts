import { ARCHITECTURE_STYLE_MATRIX } from './patterns-packs.js';
import type {
  ArchitectureAndPatternsPack,
  DomainBlueprintDefinition,
  DomainEngineeringPack,
} from './types.js';

export type ExtraDomainId = 'chat-sns' | 'booking';

export const EXTRA_BLUEPRINTS: Record<ExtraDomainId, DomainBlueprintDefinition> = {
  'chat-sns': {
    id: 'chat-sns',
    badge: 'CASE 05 · CHAT & SNS FEED',
    title: '실시간 채팅 · SNS 피드 (카톡·인스타)',
    userRequestQuote: '"카카오톡 같은 실시간 채팅이랑 인스타처럼 무한스크롤 SNS 피드를 만들고 싶어!"',
    oneLineEssence:
      '메시지 즉시 전달(WebSocket + Pub/Sub), 100만 건이 쌓여도 안 느려지는 Cursor 페이징, 그리고 셀럽 팔로워 1,000만 명 쓰기 폭탄을 피하는 하이브리드 Fan-out이 핵심입니다.',
    kidMetaphorTitle: '아파트 우편함과 동네 확성기',
    kidMetaphorDetail:
      '친구 10명이 올린 글은 내 우편함(타임라인 캐시)에 미리 꽂아두면 열자마자 0.01초 만에 보입니다. 하지만 연예인(팔로워 1,000만 명)이 글 올릴 때마다 1,000만 우편함에 뛰어다니면 집배원이 쓰러지니, 연예인 글만 "우편함 열 때 게시판에서 합쳐 보기"로 섞어 쓰는 게 SNS 설계의 비밀입니다.',
    readWriteRatio: 'SNS 피드 읽기 99% : 채팅 쓰기·전파 실시간 폭주',
    topPriority: '실시간 전달(지연 100ms 이하) · 무한스크롤 성능 · Fan-out 균형',
    defaultRequirements: ['realtime_chat', 'cursor_feed'],
    requirements: [
      {
        id: 'realtime_chat',
        label: '실시간 1:1 / 단톡방 WebSocket + 읽음(Unread) 표시',
        shortTag: 'WS·PubSub',
        userPromptQuote: '"내가 메시지 보내면 상대 화면에 0.1초 만에 뜨고, 안 읽은 숫자(1)가 실시간으로 사라져야 해요!"',
        whyItChangesDesign:
          '서버가 2대 이상일 때 1번 서버 유저가 보낸 메시지를 2번 서버 유저에게 밀어주려면 WebSocket Gateway + Redis Pub/Sub(채널 방송)이 필수이며, 읽음 표시는 last_read_message_id 커서 1개로 관리해야 DB 쓰기가 안 터집니다.',
        addedComponents: ['WebSocket Gateway', 'Redis Pub/Sub 멀티노드 방송 + Unread 커서'],
        tradeOff: '상시 소켓 연결 관리, 모바일 백그라운드 전환 시 Push(FCM/APNs) 폴백 처리가 필요합니다.',
        activatesNodeIds: ['edge-ws', 'async-pubsub'],
        activatesEdgeIds: ['e-client-ws', 'e-ws-chat', 'e-chat-pubsub'],
        relatedStageId: 6,
      },
      {
        id: 'cursor_feed',
        label: '1,000만 개 게시글 무한스크롤 피드 & 팔로우 타임라인',
        shortTag: 'Cursor·Fan-out',
        userPromptQuote: '"스크롤을 아무리 내려도 버벅이지 않고 새 글이 올라와도 중복 노출이 없어야 해요!"',
        whyItChangesDesign:
          'OFFSET 페이징은 뒤로 갈수록 느려지고 새 글이 추가되면 중복 노출됩니다. 정렬된 ID(Snowflake/PK) 기준 Cursor 페이징과 Redis 타임라인 캐시(하이브리드 Fan-out)로 1ms 피드를 만듭니다.',
        addedComponents: ['Cursor-Based Pagination (Keyset)', 'Redis 타임라인 캐시 + 하이브리드 Fan-out'],
        tradeOff: '페이지 번호("17페이지로 바로 점프") UI 대신 "더보기/무한스크롤" UX로 설계해야 합니다.',
        activatesNodeIds: ['async-pubsub', 'data-replica'],
        activatesEdgeIds: ['e-chat-pubsub', 'e-chat-replica', 'e-db-replica'],
        relatedStageId: 3,
      },
      {
        id: 'media_upload',
        label: '사진·동영상 첨부 + 썸네일 리사이징 + CDN 전송',
        shortTag: 'Presigned·CDN',
        userPromptQuote: '"유저가 10MB 고화질 사진이랑 영상을 채팅·피드에 올릴 거예요!"',
        whyItChangesDesign:
          '이미지 파일을 API 서버를 거쳐 DB에 넣으면 서버 메모리와 트래픽이 즉시 마비됩니다. 서버는 S3 Presigned URL(업로드 티켓)만 발급하고, 이미지는 오브젝트 스토리지(S3/R2) + CDN에서 직접 서빙합니다.',
        addedComponents: ['S3/R2 Presigned URL 직통 업로드', '비동기 썸네일 워커 + CDN'],
        tradeOff: '업로드 완료 후 DB에 URL을 연결하는 2단계 흐름과 미사용 고아 파일 정리 배치가 필요합니다.',
        activatesNodeIds: ['async-media'],
        activatesEdgeIds: ['e-client-media', 'e-chat-media'],
        relatedStageId: 1,
      },
      {
        id: 'spam_guard',
        label: '도배 봇 차단 · 오프라인 푸시 알림(FCM/APNs)',
        shortTag: 'RateLimit·Push',
        userPromptQuote: '"초당 100개씩 도배하는 봇을 막고, 앱 꺼둔 상대에게는 푸시 알림을 보내주세요!"',
        whyItChangesDesign:
          '유저당/방당 토큰 버킷 Rate Limit으로 도배를 앞단에서 차단하고, 소켓이 끊겨 있는 오프라인 유저에게는 메시지 큐를 통해 FCM/APNs 푸시를 비동기로 발송합니다.',
        addedComponents: ['유저·방 단위 Rate Limiter (429)', '오프라인 Push 알림 워커'],
        tradeOff: '단톡방 1,000명에게 동시 푸시를 보낼 때 알림 폭탄 방지(디바운싱/묶음 발송) 정책이 필요합니다.',
        activatesNodeIds: ['edge-limit', 'async-media'],
        activatesEdgeIds: ['e-client-limit', 'e-limit-chat', 'e-chat-media'],
        relatedStageId: 6,
      },
    ],
    nodes: [
      {
        id: 'client',
        zone: 'client',
        title: '채팅·SNS 앱',
        subtitle: 'WS 수신 · 무한스크롤',
        metaphor: '톡 보내고 피드 보는 유저',
        alwaysOn: true,
        triggeredBy: [],
        relatedStageId: 0,
        x: 78,
        y: 182,
      },
      {
        id: 'edge-limit',
        zone: 'edge',
        title: 'Rate Limit · 인증',
        subtitle: 'JWT · 도배 429 차단',
        metaphor: '도배꾼 막는 아파트 경비실',
        alwaysOn: false,
        triggeredBy: ['spam_guard'],
        relatedStageId: 6,
        x: 248,
        y: 112,
      },
      {
        id: 'edge-ws',
        zone: 'edge',
        title: 'WebSocket Gateway',
        subtitle: '상시 소켓 연결 관리',
        metaphor: '집집마다 연결된 인터폰',
        alwaysOn: false,
        triggeredBy: ['realtime_chat'],
        relatedStageId: 6,
        x: 248,
        y: 252,
      },
      {
        id: 'app-chat',
        zone: 'app',
        title: '채팅 · 피드 API 서버',
        subtitle: 'Cursor · Fan-out 제어',
        metaphor: '메시지 분류·배달 센터',
        alwaysOn: true,
        triggeredBy: [],
        relatedStageId: 7,
        x: 432,
        y: 182,
      },
      {
        id: 'async-pubsub',
        zone: 'async',
        title: 'Redis Pub/Sub · 피드캐시',
        subtitle: '멀티노드 방송 · 타임라인',
        metaphor: '동네 확성기 & 우편함 캐시',
        alwaysOn: false,
        triggeredBy: ['realtime_chat', 'cursor_feed'],
        relatedStageId: 6,
        x: 616,
        y: 112,
      },
      {
        id: 'async-media',
        zone: 'async',
        title: 'S3/CDN · Push 워커',
        subtitle: 'Presigned · 썸네일 · FCM',
        metaphor: '사진 전용 택배 창고 & 알림 벨',
        alwaysOn: false,
        triggeredBy: ['media_upload', 'spam_guard'],
        relatedStageId: 1,
        x: 616,
        y: 252,
      },
      {
        id: 'data-primary',
        zone: 'data',
        title: '메시지·게시글 DB',
        subtitle: '시간정렬 PK · 영구저장',
        metaphor: '채팅 대화 기록 보관소',
        alwaysOn: true,
        triggeredBy: [],
        relatedStageId: 0,
        x: 782,
        y: 112,
      },
      {
        id: 'data-replica',
        zone: 'data',
        title: '피드 Read Replica',
        subtitle: 'Cursor 고속 무한스크롤',
        metaphor: '읽기 전용 타임라인 도서관',
        alwaysOn: false,
        triggeredBy: ['cursor_feed'],
        relatedStageId: 3,
        x: 782,
        y: 252,
      },
    ],
    edges: [
      { id: 'e-client-chat', from: 'client', to: 'app-chat', label: 'HTTP', alwaysOn: true, triggeredBy: [], kind: 'sync' },
      { id: 'e-client-limit', from: 'client', to: 'edge-limit', label: '요청 검사', alwaysOn: false, triggeredBy: ['spam_guard'], kind: 'protect' },
      { id: 'e-limit-chat', from: 'edge-limit', to: 'app-chat', label: '허용분만', alwaysOn: false, triggeredBy: ['spam_guard'], kind: 'protect' },
      { id: 'e-client-ws', from: 'client', to: 'edge-ws', label: 'WS 상시', alwaysOn: false, triggeredBy: ['realtime_chat'], kind: 'async' },
      { id: 'e-ws-chat', from: 'edge-ws', to: 'app-chat', label: '메시지', alwaysOn: false, triggeredBy: ['realtime_chat'], kind: 'async' },
      { id: 'e-chat-db', from: 'app-chat', to: 'data-primary', label: 'INSERT', alwaysOn: true, triggeredBy: [], kind: 'sync' },
      { id: 'e-chat-pubsub', from: 'app-chat', to: 'async-pubsub', label: '방송/캐시', alwaysOn: false, triggeredBy: ['realtime_chat', 'cursor_feed'], kind: 'cache' },
      { id: 'e-client-media', from: 'client', to: 'async-media', label: '직통 업로드', alwaysOn: false, triggeredBy: ['media_upload'], kind: 'async' },
      { id: 'e-chat-media', from: 'app-chat', to: 'async-media', label: '티켓/Push', alwaysOn: false, triggeredBy: ['media_upload', 'spam_guard'], kind: 'async' },
      { id: 'e-chat-replica', from: 'app-chat', to: 'data-replica', label: 'Cursor 조회', alwaysOn: false, triggeredBy: ['cursor_feed'], kind: 'cache' },
      { id: 'e-db-replica', from: 'data-primary', to: 'data-replica', label: '복제', alwaysOn: false, triggeredBy: ['cursor_feed'], kind: 'async' },
    ],
    schemas: [
      {
        tableName: 'messages',
        purpose: '채팅방별 영구 대화 기록 (시간 정렬 ID)',
        columns: ['id BIGINT PK (시간순 Snowflake/ULID)', 'room_id BIGINT IDX', 'sender_id BIGINT', 'content TEXT', 'media_url NULLABLE'],
        keyDesignNote: '(room_id, id DESC) 복합 인덱스를 걸면 1,000만 건이 쌓여도 "최근 메시지 30개"가 1ms 안에 나옵니다.',
      },
      {
        tableName: 'room_members (Unread 커서)',
        purpose: '채팅방 참여자 & 마지막 읽은 메시지 포인터',
        columns: ['room_id PK', 'user_id PK', 'last_read_msg_id BIGINT', 'muted BOOLEAN'],
        keyDesignNote: '메시지마다 읽음 행을 만들면 100명 단톡방에 100배 폭증합니다! 유저당 last_read_msg_id 숫자 1개만 갱신합니다.',
      },
      {
        tableName: 'posts & follows',
        purpose: 'SNS 게시글과 팔로우 그래프',
        columns: ['posts(id PK, author_id IDX, body, created_at)', 'follows(follower_id PK, followee_id PK)'],
        keyDesignNote: '일반 유저 글은 팔로워 Redis 피드에 푸시(Fan-out on Write), 셀럽(팔로워 10만+) 글은 조회 시 합칩니다.',
      },
    ],
    risks: [
      {
        id: 'chat-offset-trap',
        severity: 'critical',
        trapTitle: '무한스크롤에 OFFSET 100000 사용 → 느려지고 글 중복/누락 발생',
        whatGoesWrong:
          'OFFSET은 앞의 10만 행을 전부 읽고 버립니다. 게다가 스크롤 도중 새 글이 올라오면 행 번호가 밀려 방금 본 글이 또 나옵니다.',
        mustHandleTitle: 'Cursor-Based (Keyset) Pagination: WHERE id < :cursor LIMIT 20',
        mustHandleDetail:
          '마지막으로 본 글의 id를 커서로 넘기면 B-Tree 인덱스에서 바로 점프해 1페이지나 10,000페이지나 똑같이 1ms가 걸립니다.',
        triggeredBy: ['cursor_feed'],
        relatedStageId: 3,
        relatedStageLabel: 'Stage 3 10만 행 인덱스 속도 비교 실습하기',
      },
      {
        id: 'chat-celebrity',
        severity: 'critical',
        trapTitle: '팔로워 1,000만 명 연예인이 글 1개 올리자 쓰기 1,000만 건 폭탄(Celebrity Problem)',
        whatGoesWrong:
          '모든 유저 글을 팔로워 타임라인에 미리 복사(Fan-out on Write)하면 인플루언서가 글 올릴 때마다 큐와 DB가 수십 분간 마비됩니다.',
        mustHandleTitle: '하이브리드 Fan-out (일반 유저=Write 시 배달, 셀럽=Read 시 병합)',
        mustHandleDetail:
          '팔로워 5,000명 미만은 작성 시 Redis 타임라인에 밀어넣고, 대형 인플루언서 글만 피드 조회 시 실시간으로 합쳐 정렬합니다.',
        triggeredBy: ['cursor_feed'],
        relatedStageId: 6,
        relatedStageLabel: 'Stage 6 캐시·확장 패턴 실습하기',
      },
      {
        id: 'chat-media-oom',
        severity: 'high',
        trapTitle: '10MB 사진·동영상을 Node.js API 서버로 직접 받아 DB BLOB에 저장 → 서버 메모리 사망',
        whatGoesWrong:
          '동시 50명만 사진 올려도 API 서버 RAM이 500MB 치솟아 OOM 크래시하고 채팅까지 끊깁니다.',
        mustHandleTitle: 'S3/R2 Presigned URL 직통 업로드 + CDN 서빙',
        mustHandleDetail:
          'API 서버는 5분짜리 서명된 업로드 URL만 발급하고, 앱이 S3로 직접 올린 뒤 URL 문자열만 DB에 저장합니다.',
        triggeredBy: ['media_upload'],
        relatedStageId: 1,
        relatedStageLabel: 'Stage 1 Event Loop 보호 실습하기',
      },
      {
        id: 'chat-dup-msg',
        severity: 'high',
        trapTitle: '엘리베이터에서 톡 전송 눌렀는데 재시도로 똑같은 메시지가 3번 전송됨',
        whatGoesWrong:
          '모바일 네트워크 재접속 시 클라이언트가 같은 메시지를 다시 보내 채팅창에 똑같은 말이 3줄 도배됩니다.',
        mustHandleTitle: '클라이언트 임시 ID(client_msg_id) 기반 멱등 저장 (UNIQUE)',
        mustHandleDetail:
          '메시지마다 클라이언트가 UUID를 붙여 보내고 서버가 UNIQUE 제약으로 중복 INSERT를 무시합니다.',
        triggeredBy: ['realtime_chat'],
        relatedStageId: 5,
        relatedStageLabel: 'Stage 5 멱등성 중복 방어 실습하기',
      },
    ],
    scalePhases: [
      {
        phase: 'Phase 1 · MVP',
        trafficLabel: '동시 접속 100~1,000명',
        architectureSummary: '단일 Node.js(WebSocket + REST) + PostgreSQL(Cursor 인덱스) + S3 Presigned',
        doNow: 'Cursor 페이징, client_msg_id 중복 방지, S3 직통 업로드, (room_id, id DESC) 인덱스만 정확히!',
        doNotOverEngineer: '유저 500명일 때 Kafka나 Cassandra를 깔지 마세요. PostgreSQL 1대로 하루 수백만 메시지 거뜬합니다.',
      },
      {
        phase: 'Phase 2 · 성장기',
        trafficLabel: '동시 접속 1만~5만 명',
        architectureSummary: '멀티 WebSocket 서버 + Redis Pub/Sub + Redis 피드 캐시 + Read Replica',
        doNow: 'WebSocket 서버 수평 확장 + Redis Pub/Sub 연결, 오프라인 FCM/APNs 푸시 워커 분리',
        doNotOverEngineer: '읽음 표시를 메시지별 테이블로 쪼개지 말고 last_read_msg_id 커서 1개로 유지합니다.',
      },
      {
        phase: 'Phase 3 · 대형 스케일',
        trafficLabel: 'MAU 수백만+ (카톡·인스타급)',
        architectureSummary: '전용 Socket Edge 클러스터 + Kafka 메시지 파이프라인 + 하이브리드 Fan-out + 방 ID 샤딩',
        doNow: '셀럽 하이브리드 Fan-out, 메시지 테이블 room_id 기준 샤딩/월별 파티셔닝, 글로벌 이미지 CDN',
        doNotOverEngineer: '실시간 채팅 경로와 피드 추천/분석 경로는 반드시 큐로 분리해 추천 장애가 채팅을 못 막게 합니다.',
      },
    ],
  },

  booking: {
    id: 'booking',
    badge: 'CASE 06 · TICKETING & BOOKING',
    title: '콘서트 티켓팅 · 선착순 예약 (인터파크·캐치테이블)',
    userRequestQuote: '"아이유 콘서트 티켓팅이나 인기 식당 예약 사이트를 만들고 싶어! 같은 좌석이 절대 2명한테 팔리면 안 돼!"',
    oneLineEssence:
      '오픈 정각 20만 명 동시 유입(가상 대기열), 같은 좌석 이중 예매 0%(DB UNIQUE + 분산 락), 그리고 5분 안에 결제 안 한 좌석을 자동 회수하는 TTL 상태머신이 핵심입니다.',
    kidMetaphorTitle: '영화관 좌석표에 5분짜리 포스트잇 붙이기',
    kidMetaphorDetail:
      '매표소 문 앞에 20만 명이 한꺼번에 들어오면 창구가 부서지니 먼저 밖에서 번호표(가상 대기열)를 나눠주고 100명씩만 입장시킵니다. 손님이 A-1 좌석을 고르면 5분짜리 노란 포스트잇("결제 중")을 딱 붙여서 다른 사람은 못 고르게 막고, 5분 안에 돈 안 내면 직원이 포스트잇을 떼어 다음 손님에게 돌려줍니다.',
    readWriteRatio: '오픈 1분 전 좌석 조회 폭주 → 오픈 정각 단일 좌석 쓰기 극한 경합',
    topPriority: '이중 예약 0%(좌석 유일성) · 공정한 대기열 · 미결제 좌석 자동 회수',
    defaultRequirements: ['seat_hold_ttl', 'waiting_room'],
    requirements: [
      {
        id: 'waiting_room',
        label: '티켓 오픈 정각 20만 명 폭주 → 가상 대기열(번호표) 순차 입장',
        shortTag: '대기열·토큰',
        userPromptQuote: '"저녁 8시 정각에 20만 명이 새로고침을 연타해도 서버가 안 죽고 대기 순번을 보여줘야 해요!"',
        whyItChangesDesign:
          '20만 요청을 곧바로 좌석 DB로 보내면 0.5초 만에 전사 장애가 납니다. 앞단에 Redis ZSET 기반 가상 대기열을 두어 대기 순번을 보여주고, 초당 처리 가능한 N명에게만 입장 JWT 토큰을 발급합니다.',
        addedComponents: ['가상 대기열 (Redis ZSET 순번)', '입장 허가 단기 JWT + Edge Rate Limit'],
        tradeOff: '대기열 서버 자체가 죽으면 안 되므로 대기열은 메인 예매 DB와 완전히 분리된 경량 인프라로 띄웁니다.',
        activatesNodeIds: ['edge-queue', 'async-redis-lock'],
        activatesEdgeIds: ['e-client-queue', 'e-queue-api', 'e-queue-redis'],
        relatedStageId: 6,
      },
      {
        id: 'seat_hold_ttl',
        label: '좌석 5분 임시 선점(HOLD) + 미결제 시 자동 해제(TTL)',
        shortTag: '유니크·TTL 회수',
        userPromptQuote: '"A-1 좌석을 잡으면 5분 동안 남이 못 잡게 잠그고, 결제 포기하면 자동으로 다시 풀려야 해요!"',
        whyItChangesDesign:
          '단순 "예매 완료"만 있으면 결제창에서 2명이 동시에 A-1을 결제해버립니다. AVAILABLE → HOLD(5분 만료시각) → CONFIRMED 상태머신 + DB UNIQUE 제약 + 만료 좌석 회수 워커가 필수입니다.',
        addedComponents: ['Redis 분산 락 + DB UNIQUE(event, seat)', '5분 TTL 만료 좌석 자동 회수 워커'],
        tradeOff: '유저가 4분 59초에 결제 버튼을 눌렀는데 5분 01초에 PG 승인이 떨어지는 경계 케이스(자동 취소/환불) 처리가 필요합니다.',
        activatesNodeIds: ['app-seat-lock', 'async-expiry'],
        activatesEdgeIds: ['e-api-lock', 'e-lock-db', 'e-expiry-db'],
        relatedStageId: 4,
      },
      {
        id: 'pg_checkout',
        label: '결제 승인 연동 + 중복 발권 차단 (Idempotency)',
        shortTag: '결제·멱등성',
        userPromptQuote: '"좌석 잡고 카드 결제 눌렀을 때 중복 결제나 티켓 2장 발권이 절대 나면 안 돼요!"',
        whyItChangesDesign:
          '선점한 좌석의 결제 확정 단계에서 네트워크 재시도가 와도 정확히 1장만 발권되도록 Idempotency-Key + 좌석 소유자/만료시각 재검증을 트랜잭션으로 묶습니다.',
        addedComponents: ['Idempotency-Key 결제 확정', '소유자·만료시각 원자 검증'],
        tradeOff: 'PG 승인은 됐는데 선점 시간(5분)이 이미 지나 좌석이 풀린 경우 즉시 PG 자동 망취소(Auto-Cancel)를 호출해야 합니다.',
        activatesNodeIds: ['async-expiry'],
        activatesEdgeIds: ['e-api-expiry'],
        relatedStageId: 5,
      },
      {
        id: 'macro_defense',
        label: '암표 매크로 봇 차단 · 좌석 현황 초고속 조회',
        shortTag: '봇차단·캐시',
        userPromptQuote: '"초당 50번씩 좌석 새로고침하는 암표 매크로를 막고, 잔여 좌석 수는 빠르게 보여주세요!"',
        whyItChangesDesign:
          '1인당 예매 매수 제한 + 토큰 버킷 Rate Limit으로 매크로를 끊고, 구역별 잔여 좌석 수는 1~2초 짧은 캐시/Redis 카운터로 서빙해 DB 조회 폭주를 막습니다.',
        addedComponents: ['매크로 Rate Limit + 1인 매수 제한', '잔여 좌석 수 Redis 고속 캐시'],
        tradeOff: '구역 목록 잔여 숫자가 실제와 1초 오차가 날 수 있으므로 최종 좌석 클릭 시점에만 DB에서 엄격 검증합니다.',
        activatesNodeIds: ['async-redis-lock', 'data-replica'],
        activatesEdgeIds: ['e-api-redis', 'e-api-replica', 'e-db-replica'],
        relatedStageId: 3,
      },
    ],
    nodes: [
      {
        id: 'client',
        zone: 'client',
        title: '예매 웹 · 앱',
        subtitle: '대기 순번 · 좌석맵 클릭',
        metaphor: '8시 정각 대기하는 예매자',
        alwaysOn: true,
        triggeredBy: [],
        relatedStageId: 0,
        x: 78,
        y: 182,
      },
      {
        id: 'edge-queue',
        zone: 'edge',
        title: '가상 대기열 · Rate Limit',
        subtitle: '20만 명 순번 · 입장 토큰',
        metaphor: '매표소 앞 번호표 문지기',
        alwaysOn: false,
        triggeredBy: ['waiting_room'],
        relatedStageId: 6,
        x: 248,
        y: 182,
      },
      {
        id: 'app-api',
        zone: 'app',
        title: '예매 · 발권 API 서버',
        subtitle: '입장 토큰 검증 · 상태머신',
        metaphor: '티켓 창구 직원',
        alwaysOn: true,
        triggeredBy: [],
        relatedStageId: 7,
        x: 432,
        y: 112,
      },
      {
        id: 'app-seat-lock',
        zone: 'app',
        title: '좌석 선점(HOLD) 엔진',
        subtitle: '5분 TTL · 이중예약 0%',
        metaphor: '좌석표에 5분 포스트잇 붙이기',
        alwaysOn: false,
        triggeredBy: ['seat_hold_ttl'],
        relatedStageId: 4,
        x: 432,
        y: 252,
      },
      {
        id: 'async-redis-lock',
        zone: 'async',
        title: 'Redis 대기열 · 분산락',
        subtitle: 'ZSET 순번 · SET NX EX',
        metaphor: '초고속 번호표 기계 & 임시 자물쇠',
        alwaysOn: false,
        triggeredBy: ['waiting_room', 'macro_defense'],
        relatedStageId: 6,
        x: 616,
        y: 112,
      },
      {
        id: 'async-expiry',
        zone: 'async',
        title: 'PG 결제 · 만료 회수 워커',
        subtitle: '멱등 발권 · 5분 미결제 해제',
        metaphor: '안 산 포스트잇 떼는 순찰 직원',
        alwaysOn: false,
        triggeredBy: ['seat_hold_ttl', 'pg_checkout'],
        relatedStageId: 5,
        x: 616,
        y: 252,
      },
      {
        id: 'data-primary',
        zone: 'data',
        title: '예매 원장 DB (ACID)',
        subtitle: 'UNIQUE(event_id, seat_no)',
        metaphor: '중복 발권 불가 최종 좌석 장부',
        alwaysOn: true,
        triggeredBy: [],
        relatedStageId: 4,
        x: 782,
        y: 112,
      },
      {
        id: 'data-replica',
        zone: 'data',
        title: '좌석 현황 Read Replica',
        subtitle: '잔여석 조회 분산',
        metaphor: '로비 대형 잔여석 전광판',
        alwaysOn: false,
        triggeredBy: ['macro_defense'],
        relatedStageId: 3,
        x: 782,
        y: 252,
      },
    ],
    edges: [
      { id: 'e-client-api', from: 'client', to: 'app-api', label: 'HTTP', alwaysOn: true, triggeredBy: [], kind: 'sync' },
      { id: 'e-client-queue', from: 'client', to: 'edge-queue', label: '20만 유입', alwaysOn: false, triggeredBy: ['waiting_room'], kind: 'protect' },
      { id: 'e-queue-api', from: 'edge-queue', to: 'app-api', label: '입장 토큰', alwaysOn: false, triggeredBy: ['waiting_room'], kind: 'protect' },
      { id: 'e-queue-redis', from: 'edge-queue', to: 'async-redis-lock', label: 'ZSET 순번', alwaysOn: false, triggeredBy: ['waiting_room'], kind: 'cache' },
      { id: 'e-api-db', from: 'app-api', to: 'data-primary', label: '발권 SQL', alwaysOn: true, triggeredBy: [], kind: 'sync' },
      { id: 'e-api-lock', from: 'app-api', to: 'app-seat-lock', label: '좌석 선점', alwaysOn: false, triggeredBy: ['seat_hold_ttl'], kind: 'protect' },
      { id: 'e-lock-db', from: 'app-seat-lock', to: 'data-primary', label: 'UNIQUE 락', alwaysOn: false, triggeredBy: ['seat_hold_ttl'], kind: 'protect' },
      { id: 'e-api-redis', from: 'app-api', to: 'async-redis-lock', label: '잔여석 캐시', alwaysOn: false, triggeredBy: ['macro_defense'], kind: 'cache' },
      { id: 'e-api-expiry', from: 'app-api', to: 'async-expiry', label: 'PG 멱등', alwaysOn: false, triggeredBy: ['pg_checkout'], kind: 'async' },
      { id: 'e-expiry-db', from: 'async-expiry', to: 'data-primary', label: '만료 회수', alwaysOn: false, triggeredBy: ['seat_hold_ttl'], kind: 'async' },
      { id: 'e-api-replica', from: 'app-api', to: 'data-replica', label: 'SELECT', alwaysOn: false, triggeredBy: ['macro_defense'], kind: 'cache' },
      { id: 'e-db-replica', from: 'data-primary', to: 'data-replica', label: '복제', alwaysOn: false, triggeredBy: ['macro_defense'], kind: 'async' },
    ],
    schemas: [
      {
        tableName: 'event_seats',
        purpose: '공연/식당별 좌석 상태 및 5분 임시 선점 관리',
        columns: ['id PK', 'event_id BIGINT', 'seat_no VARCHAR(16)', 'status (OPEN|HOLD|SOLD)', 'hold_user_id', 'hold_expires_at TIMESTAMP'],
        keyDesignNote: 'UNIQUE(event_id, seat_no) 제약으로 어떤 레이스 컨디션에서도 같은 좌석이 2개 행으로 생기는 걸 물리 차단합니다.',
      },
      {
        tableName: 'reservations',
        purpose: '최종 확정된 티켓/예약 원장 & 멱등 결제 키',
        columns: ['id PK', 'event_id FK', 'seat_id FK UNIQUE', 'user_id FK', 'idempotency_key UNIQUE', 'status (CONFIRMED|CANCELLED)'],
        keyDesignNote: 'seat_id에 부분 유니크 인덱스(WHERE status = CONFIRMED)를 걸면 취소된 좌석은 다시 팔 수 있으면서 중복 확정은 0% 막습니다.',
      },
      {
        tableName: 'Redis Queue & Hold Keys',
        purpose: '초고속 대기 순번(ZSET) 및 5분 좌석 잠금(SET NX EX)',
        columns: ['ZADD queue:event:1 <timestamp> <user_id>', 'SET seat:1:A1 <user_id> NX EX 300'],
        keyDesignNote: 'SET ... NX EX 300은 "키가 없을 때만 300초 잠그기"를 Redis에서 원자적으로 실행해 DB 부하를 99% 덜어줍니다.',
      },
    ],
    risks: [
      {
        id: 'book-double-seat',
        severity: 'critical',
        trapTitle: 'VIP A-1 좌석을 500명이 동시 클릭 → 2명에게 같은 좌석 중복 발권!',
        whatGoesWrong:
          'SELECT status FROM event_seats로 확인 후 UPDATE하면 0.002초 사이에 두 사람이 똑같이 "빈 좌석!"으로 보고 결제까지 통과합니다.',
        mustHandleTitle: '조건부 원자적 선점 UPDATE + DB UNIQUE(event_id, seat_no)',
        mustHandleDetail:
          'UPDATE event_seats SET status = HOLD WHERE id = ? AND (status = OPEN OR (status = HOLD AND hold_expires_at < NOW())) 로 한 줄에 선점합니다.',
        triggeredBy: ['seat_hold_ttl'],
        relatedStageId: 4,
        relatedStageLabel: 'Stage 4 동시성 락 실습하기',
      },
      {
        id: 'book-zombie-hold',
        severity: 'critical',
        trapTitle: '좌석만 잡아놓고 결제창 닫아버림 → 실제 빈 좌석인데 영원히 매진 상태',
        whatGoesWrong:
          'HOLD 상태에 만료 시각(TTL)이 없으면 10분 만에 매크로·이탈 유저가 모든 좌석을 잠가버려 티켓이 1장도 안 팔립니다.',
        mustHandleTitle: 'hold_expires_at (5분 만료) + 조건부 재선점 + 주기적 회수 워커',
        mustHandleDetail:
          '만료 시각이 지난 HOLD 좌석은 워커가 OPEN으로 되돌리고, 워커가 돌기 전이라도 다른 유저가 조건부 UPDATE로 즉시 가져갈 수 있게 설계합니다.',
        triggeredBy: ['seat_hold_ttl'],
        relatedStageId: 4,
        relatedStageLabel: 'Stage 4 트랜잭션 상태 제어 실습하기',
      },
      {
        id: 'book-open-crash',
        severity: 'critical',
        trapTitle: '티켓 오픈 8시 정각 20만 명 동시 새로고침 → 예매 DB 1초 만에 사망',
        whatGoesWrong:
          '20만 요청이 그대로 좌석 조회 SQL을 때리면 커넥션 풀이 고갈되어 1명도 예매를 못 합니다.',
        mustHandleTitle: '가상 대기열(Redis ZSET) + 입장 허가 JWT 토큰 게이트',
        mustHandleDetail:
          '대기열 서버에서 번호표를 발급하고, 초당 예매 서버가 소화할 수 있는 500명씩만 유효기간 10분짜리 입장 JWT를 발급해 통과시킵니다.',
        triggeredBy: ['waiting_room'],
        relatedStageId: 6,
        relatedStageLabel: 'Stage 6 Rate Limit·트래픽 제어 실습하기',
      },
      {
        id: 'book-late-pay',
        severity: 'high',
        trapTitle: '5분 02초에 카드 결제가 승인됐는데 좌석은 이미 5분 00초에 남에게 넘어감',
        whatGoesWrong:
          '결제창에서 오래 망설이다 5분 만료 직후 결제가 완료되면 돈은 나갔는데 좌석이 없는 대참사가 납니다.',
        mustHandleTitle: '결제 확정 직전 소유자·만료시각 재검증 + 실패 시 PG 즉시 자동 망취소',
        mustHandleDetail:
          'DB 확정 시 hold_user_id === user_id AND hold_expires_at > NOW()를 원자 검증하고, 실패하면 즉시 PG 취소 API를 호출해 자동 환불합니다.',
        triggeredBy: ['pg_checkout'],
        relatedStageId: 5,
        relatedStageLabel: 'Stage 5 멱등성·결제 정합성 실습하기',
      },
    ],
    scalePhases: [
      {
        phase: 'Phase 1 · MVP',
        trafficLabel: '동네 식당·소규모 클래스 (동시 100명)',
        architectureSummary: '단일 API 서버 + PostgreSQL(UNIQUE + hold_expires_at 조건부 UPDATE)',
        doNow: 'DB UNIQUE 제약 + 5분 만료 HOLD 상태머신 + 결제 멱등키 3가지만 확실히!',
        doNotOverEngineer: '동시 100명 예약에 Redis 가상 대기열 서버를 따로 띄울 필요는 없습니다.',
      },
      {
        phase: 'Phase 2 · 성장기',
        trafficLabel: '인기 팝업·레스토랑 (오픈 시 동시 5,000명)',
        architectureSummary: 'Rate Limit + Redis 좌석 선점(SET NX EX) + Read Replica 잔여석 조회',
        doNow: '오픈 10분 전 서버 Pre-Warming, 매크로 IP/계정 Rate Limit, 잔여석 1초 캐싱',
        doNotOverEngineer: '캐시 잔여석이 1초 틀려도 괜찮습니다. 최종 선점 순간의 DB 원자성만 지키면 됩니다.',
      },
      {
        phase: 'Phase 3 · 대형 스케일',
        trafficLabel: '대형 콘서트 티켓팅 (동시 20만~100만 명)',
        architectureSummary: '독립 가상 대기열 클러스터(Redis ZSET + Edge CDN) + 예매 코어 분리 + 자동 망취소 워커',
        doNow: '대기열 페이지는 정적 CDN+경량 Redis로 완전 분리해 100만 명이 와도 대기화면은 100% 생존시킵니다.',
        doNotOverEngineer: '대기열 서버가 예매 DB를 단 1번도 조회하지 않게 완벽히 끊어내는 게 핵심입니다.',
      },
    ],
  },
};

export const EXTRA_ENGINEERING_PACKS: Record<
  ExtraDomainId,
  Omit<DomainEngineeringPack, 'architectureAndPatterns' | 'quiz'>
> = {
  'chat-sns': {
    erdTables: [
      {
        id: 'rooms',
        tableName: 'chat_rooms',
        roleLabel: '채팅방 메타 정보',
        x: 34,
        y: 22,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'type', type: 'DM|GROUP' },
          { name: 'last_msg_id', type: 'BIGINT' },
          { name: 'updated_at', type: 'TIMESTAMP', key: 'IDX' },
        ],
      },
      {
        id: 'messages',
        tableName: 'messages',
        roleLabel: '시간정렬 메시지 원장',
        x: 526,
        y: 22,
        columns: [
          { name: 'id', type: 'BIGINT (Snowflake)', key: 'PK' },
          { name: 'room_id', type: 'BIGINT', key: 'IDX' },
          { name: 'client_msg_id', type: 'UUID', key: 'UQ' },
          { name: 'content', type: 'TEXT' },
        ],
      },
      {
        id: 'room_members',
        tableName: 'room_members',
        roleLabel: '읽음 커서 (Unread 계산)',
        x: 34,
        y: 174,
        columns: [
          { name: 'room_id', type: 'BIGINT', key: 'PK' },
          { name: 'user_id', type: 'BIGINT', key: 'PK' },
          { name: 'last_read_id', type: 'BIGINT' },
          { name: 'joined_at', type: 'TIMESTAMP' },
        ],
      },
      {
        id: 'posts',
        tableName: 'posts (SNS 피드)',
        roleLabel: '무한스크롤 Cursor 테이블',
        x: 526,
        y: 174,
        columns: [
          { name: 'id', type: 'BIGINT (Snowflake)', key: 'PK' },
          { name: 'author_id', type: 'BIGINT', key: 'IDX' },
          { name: 'media_url', type: 'VARCHAR (CDN)' },
          { name: 'created_at', type: 'TIMESTAMP' },
        ],
      },
    ],
    erdRelations: [
      { id: 'c1', fromTableId: 'rooms', toTableId: 'messages', cardinality: '1:N', label: '방 1 : 메시지 N (room_id, id DESC)' },
      { id: 'c2', fromTableId: 'rooms', toTableId: 'room_members', cardinality: '1:N', label: '유저별 last_read_id 커서 1개' },
      { id: 'c3', fromTableId: 'room_members', toTableId: 'posts', cardinality: 'ASYNC', label: '팔로우 피드 Cursor 조회' },
    ],
    sqlExamples: [
      {
        id: 'chat-cursor-sql',
        kind: 'QUERY',
        title: '1. 1,000만 건에서도 1ms 유지하는 Cursor 무한스크롤 SQL (OFFSET 금지!)',
        purpose: 'OFFSET 대신 마지막으로 본 id보다 작은 행을 복합 인덱스에서 즉시 점프해 가져옵니다.',
        sql: `-- 복합 인덱스: CREATE INDEX idx_msg_room_id ON messages (room_id, id DESC);
-- 첫 페이지는 :cursor_id 없이, 다음 페이지부터 직전 응답의 마지막 id 전달!
SELECT id, sender_id, content, media_url, created_at
FROM messages
WHERE room_id = :room_id
  AND id < :cursor_id
ORDER BY id DESC
LIMIT 30;`,
        kidExplanation:
          '책 500쪽을 펼칠 때 1쪽부터 한 장씩 500번 넘기는 게 OFFSET이고, 책갈피(:cursor_id) 꽂아둔 곳에서 바로 다음 30줄 읽는 게 Cursor 페이징입니다.',
        antiPatternWarning:
          'OFFSET 100000 LIMIT 30은 앞 10만 행을 전부 읽고 버려 DB CPU를 태우며, 새 메시지가 오면 같은 대화가 중복 노출됩니다.',
      },
      {
        id: 'chat-unread-sql',
        kind: 'QUERY',
        title: '2. 메시지 100만 개 방에서도 가벼운 안 읽음(Unread) 카운트 & 읽음 갱신',
        purpose: '메시지별 읽음 행을 쌓지 않고 유저의 last_read_id 포인터 1개만 전진시킵니다.',
        sql: `-- 1) 채팅방 입장 시 읽음 포인터를 최신 메시지 ID로 전진 (GREATEST로 역행 방지)
UPDATE room_members
SET last_read_id = GREATEST(last_read_id, :latest_msg_id)
WHERE room_id = :room_id AND user_id = :user_id;

-- 2) 안 읽은 메시지 수 계산 (최대 99+까지만 세면 DB 부하 극소화!)
SELECT COUNT(*) AS unread_count
FROM (
  SELECT 1 FROM messages
  WHERE room_id = :room_id AND id > :user_last_read_id
  LIMIT 100
) t;`,
        kidExplanation:
          '100명이 읽을 때마다 메시지 밑에 도장 100개 찍는 대신, 각자 "내가 몇 번 메시지까지 읽었는지" 책갈피 숫자 1개만 옮겨 놓는 초효율 설계입니다.',
        antiPatternWarning:
          'message_reads(msg_id, user_id) 테이블을 만들면 1,000명 단톡방에 메시지 1,000개만 올라와도 100만 행이 순식간에 쌓입니다.',
      },
      {
        id: 'chat-idem-insert',
        kind: 'TX',
        title: '3. 모바일 재접속 중복 전송을 막는 멱등 메시지 INSERT SQL',
        purpose: '클라이언트가 만든 client_msg_id(UUID) UNIQUE 제약으로 같은 톡 2번 저장을 차단합니다.',
        sql: `INSERT INTO messages (id, room_id, sender_id, client_msg_id, content)
VALUES (:snowflake_id, :room_id, :user_id, :client_uuid, :content)
ON CONFLICT (client_msg_id) DO NOTHING
RETURNING id, created_at;`,
        kidExplanation:
          '엘리베이터에서 톡이 안 간 줄 알고 앱이 3번 다시 보내도, 편지 고유번호(client_msg_id)가 똑같으면 우체국이 "이미 배달했어요!" 하고 1번만 저장합니다.',
        antiPatternWarning:
          '중복 방지 키 없이 전송 API를 짜면 지하철·와이파이 전환 구간에서 똑같은 채팅이 2~3줄씩 도배됩니다.',
      },
    ],
    techStack: [
      {
        category: '실시간 채팅 서버',
        recommended: 'Node.js (TypeScript + Socket.io/uWebSockets) 또는 Go',
        alternatives: '초대규모(수백만 동시 소켓)는 Elixir/Phoenix 또는 Go',
        selectionCriteria:
          '수만 개의 유휴 WebSocket 연결을 적은 메모리로 유지하고 Redis Pub/Sub과 빠르게 브리지할 수 있는 논블로킹 런타임을 고릅니다.',
        avoidMistake: '실시간 채팅에 매초 HTTP 폴링(setInterval)을 돌리면 99%가 "새 메시지 없음" 빈 요청으로 서버비만 10배 나옵니다.',
      },
      {
        category: '메시지·피드 저장소 & 캐시',
        recommended: 'PostgreSQL (복합 인덱스 + Cursor) + Redis (Pub/Sub + 피드 캐시)',
        alternatives: '수십억 건 초대형 메시지는 ScyllaDB/Cassandra 검토',
        selectionCriteria:
          '초·중규모는 PostgreSQL 1대로 관계(방/팔로우/유저)와 메시지를 깔끔히 관리하고, 실시간 방송과 핫 피드만 Redis에 둡니다.',
        avoidMistake: '유저 1,000명일 때 "디스코드가 쓴다니까" ScyllaDB를 도입하면 운영·백업하다 개발이 멈춥니다.',
      },
      {
        category: '미디어(사진·영상) & 푸시',
        recommended: 'S3 / Cloudflare R2 (Presigned URL) + CDN + FCM/APNs 워커',
        alternatives: '이미지 리사이징은 Cloudflare Images / Lambda Sharp',
        selectionCriteria:
          '대용량 파일 트래픽은 절대 API 서버를 통과시키지 않고 오브젝트 스토리지 직통 업로드 + CDN으로 떼어냅니다.',
        avoidMistake: '이미지 바이너리를 DB 컬럼(BLOB)에 저장하면 DB 백업 크기가 수백 GB로 커지고 조회가 멈춥니다.',
      },
    ],
    scalingPlaybook: {
      scaleUpSummary:
        '메시지 Primary DB는 IOPS와 메모리가 중요하므로 먼저 Scale-Up + (room_id, id DESC) 인덱스로 수천만 건까지 안정적으로 버팁니다.',
      scaleOutSummary:
        'WebSocket Gateway와 API 서버는 소켓 연결 수에 따라 Scale-Out하고, 서로 다른 서버 간 메시지 전달은 Redis Pub/Sub이 묶어줍니다.',
      domainScaleStrategy:
        '채팅·SNS는 ① OFFSET → Cursor 전환, ② 미디어 S3 직통 분리, ③ Redis Pub/Sub 멀티노드 방송, ④ 셀럽 하이브리드 Fan-out 순서로 확장합니다.',
      dbScalingOrder: [
        '1단계: 모든 무한스크롤을 OFFSET에서 Cursor(Keyset) 페이징으로 전환',
        '2단계: 이미지/영상 트래픽을 S3 Presigned + CDN으로 완전 분리',
        '3단계: 멀티 WebSocket 서버 + Redis Pub/Sub + 핫 피드 Redis 캐시',
        '4단계: 팔로워 10만+ 셀럽만 Read 시 병합하는 하이브리드 Fan-out 도입',
        '5단계: 수억 건 메시지 시 room_id 기준 수평 샤딩 + 오래된 대화 파티셔닝',
      ],
      bottleneckRecipes: [
        {
          symptom: '피드 스크롤을 50번 내리자 응답이 0.05초에서 4초로 느려짐',
          wrongReaction: 'DB CPU를 4배로 Scale-Up한다',
          rightPrescription: 'OFFSET 쿼리를 즉시 Cursor 페이징(WHERE id < :last_id LIMIT 20)으로 변경',
          strategy: 'DB/Cache',
        },
        {
          symptom: '팔로워 50만 명 인플루언서가 글 올릴 때마다 타임라인 워커가 5분간 밀림',
          wrongReaction: '워커를 100대로 늘려 50만 행을 매번 복사한다',
          rightPrescription: '팔로워 임계치(예: 1만 명) 초과 계정은 Fan-out on Write 제외 → 조회 시 실시간 병합(하이브리드)',
          strategy: 'Async/Isolate',
        },
        {
          symptom: '채팅 서버를 2대로 늘렸더니 상대방 메시지가 새로고침해야 보임',
          wrongReaction: '서버를 1대로 줄인다',
          rightPrescription: 'Redis Pub/Sub 채널(`room:{id}`)로 서버 간 실시간 브로드캐스트 연결',
          strategy: 'Scale-Out',
        },
      ],
    },
    devopsPlaybook: {
      zeroInfraHeadline: '실시간 채팅·SNS를 맨땅에서 띄울 땐 "WebSocket 지원 컨테이너 + 오브젝트 스토리지(R2/S3) + Cloudflare CDN" 3종 세트가 가장 저렴하고 강력합니다.',
      zeroInfraSteps: [
        {
          level: 'STEP A · 맨땅 0→1',
          title: '상시 컨테이너 PaaS + Managed PostgreSQL + Cloudflare R2',
          stack: 'Fly.io / Railway(WS 지원) + Supabase/Neon + Cloudflare R2(송신 트래픽 무료!) + Upstash Redis',
          why: 'SNS는 이미지 전송 트래픽 비용이 가장 무섭습니다. 송신(Egress) 비용 0원인 R2+CDN을 처음부터 쓰면 이미지 폭주에도 요금 폭탄을 피합니다.',
        },
        {
          level: 'STEP B · 성장기 운영',
          title: 'Docker + CI Cursor/중복 테스트 + 오프라인 Push 큐 분리',
          stack: 'GitHub Actions + ECS/ALB(WebSocket) + SQS/BullMQ(FCM·APNs 알림 + 썸네일 워커)',
          why: '썸네일 리사이징과 모바일 푸시 발송을 별도 워커로 분리해야 이미지 폭주 시 채팅 지연이 0ms로 유지됩니다.',
        },
        {
          level: 'STEP C · 초대형 운영',
          title: '소켓 게이트웨이 전용 풀 + 재접속 지터 + 메시지 아카이빙',
          stack: 'Dedicated WS Edge Fleet + Kafka + S3 Cold Archive + OpenTelemetry',
          why: '소켓 서버 배포 시 수십만 유저가 동시에 재접속(Reconnect Storm)하지 않도록 점진적 드레이닝과 클라이언트 랜덤 지터를 적용합니다.',
        },
      ],
      cicdPipeline: [
        { stage: '1. Lint & Schema', toolExample: 'TS strict + Shared WS DTO', whatItChecks: '채팅 이벤트 페이로드·Cursor 응답 스키마 일치 검증', failureAction: 'PR 머지 차단' },
        { stage: '2. Chat & Feed Test', toolExample: 'Vitest', whatItChecks: 'Cursor 비중복 · client_msg_id 멱등성 · Unread 계산 검증', failureAction: '빌드 중단' },
        { stage: '3. Media & Push Check', toolExample: 'Staging Sandbox', whatItChecks: 'Presigned URL 만료/용량 제한(10MB) + 썸네일 워커 확인', failureAction: '배포 보류' },
        { stage: '4. Rolling + Jitter', toolExample: 'Blue-Green / Drain', whatItChecks: '소켓 점진 종료 후 클라이언트 랜덤 지터 재연결 확인', failureAction: '이전 버전 자동 롤백' },
      ],
      environmentStrategy:
        'FCM/APNs 푸시 키와 S3 버킷을 Staging/Production으로 엄격 분리합니다. 개발 테스트 중 실수로 전체 실제 유저에게 "테스트입니다ㅎㅎ" 푸시가 날아가는 사고를 원천 차단합니다.',
      zeroDowntimeDbRule:
        '수천만 행 messages 테이블에 인덱스를 추가할 땐 반드시 CONCURRENTLY 옵션을 쓰고, 컬럼 추가 시 DEFAULT 없는 NULL 허용 컬럼부터 Expand & Contract로 배포합니다.',
      monitoringMetrics: [
        { metric: '메시지 전송 → 수신 종단 지연(P95)', threshold: '200ms 초과 지속', whyItMatters: '채팅 지연이 0.5초를 넘으면 실시간 대화가 끊기는 느낌이 납니다.' },
        { metric: '동시 WebSocket 연결 수 & 재접속률', threshold: '1분 내 10% 이상 동시 끊김', whyItMatters: '로드밸런서 타임아웃 설정 오류나 서버 OOM 크래시 징후입니다.' },
        { metric: 'Push 알림 / 썸네일 워커 큐 적체', threshold: '대기 5,000건 초과', whyItMatters: '알림이 5분 뒤에 오면 채팅 서비스 신뢰도가 급락합니다.' },
      ],
      backupAndRollback:
        '메시지 DB 일일 자동 스냅샷 + PITR 활성화, S3/R2 버킷은 Versioning + 실수 삭제 방지(Lifecycle) 정책을 적용합니다.',
      domainSpecialRule:
        '채팅·SNS DevOps 절대 원칙: 이미지/영상은 절대 API 서버를 거치지 않고 Presigned URL로 S3/R2 직통 + Staging 푸시 키 분리로 오발송 사고 0%!',
    },
  },

  booking: {
    erdTables: [
      {
        id: 'events',
        tableName: 'events',
        roleLabel: '공연 · 예약 오픈 회차',
        x: 34,
        y: 22,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'title', type: 'VARCHAR(200)' },
          { name: 'open_at', type: 'TIMESTAMP', key: 'IDX' },
          { name: 'max_per_user', type: 'INT' },
        ],
      },
      {
        id: 'event_seats',
        tableName: 'event_seats',
        roleLabel: '좌석 상태 · 5분 임시 선점(HOLD)',
        x: 526,
        y: 22,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'event_id+seat_no', type: 'COMPOSITE', key: 'UQ' },
          { name: 'status', type: 'OPEN|HOLD|SOLD' },
          { name: 'hold_expires_at', type: 'TIMESTAMP', key: 'IDX' },
        ],
      },
      {
        id: 'reservations',
        tableName: 'reservations',
        roleLabel: '최종 발권 원장 · 멱등키',
        x: 34,
        y: 174,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'seat_id', type: 'BIGINT', key: 'FK' },
          { name: 'user_id', type: 'BIGINT', key: 'IDX' },
          { name: 'idempotency_key', type: 'VARCHAR', key: 'UQ' },
        ],
      },
      {
        id: 'redis_queue',
        tableName: 'Redis 대기열 · 분산락',
        roleLabel: '20만 명 번호표 & 5분 TTL',
        x: 526,
        y: 174,
        columns: [
          { name: 'queue:event:1', type: 'ZSET (순번)' },
          { name: 'seat:1:A1', type: 'SET NX EX 300' },
          { name: 'pass_token', type: 'JWT (10분)' },
          { name: 'remain_cnt', type: 'STRING 캐시' },
        ],
      },
    ],
    erdRelations: [
      { id: 'b1', fromTableId: 'events', toTableId: 'event_seats', cardinality: '1:N', label: '회차 1 : 좌석 N (UNIQUE)' },
      { id: 'b2', fromTableId: 'event_seats', toTableId: 'reservations', cardinality: '1:1', label: '확정 좌석 1 : 티켓 1' },
      { id: 'b3', fromTableId: 'redis_queue', toTableId: 'event_seats', cardinality: 'ASYNC', label: '대기열 통과자만 선점' },
    ],
    sqlExamples: [
      {
        id: 'book-ddl',
        kind: 'DDL',
        title: '1. 이중 발권을 물리적으로 차단하는 좌석 + 부분 유니크 DDL',
        purpose: '같은 공연·좌석 번호 중복을 막고, 취소 후 재판매가 가능한 부분 유니크 인덱스를 겁니다.',
        sql: `CREATE TABLE event_seats (
  id              BIGINT PRIMARY KEY,
  event_id        BIGINT NOT NULL,
  seat_no         VARCHAR(16) NOT NULL,
  status          VARCHAR(10) NOT NULL DEFAULT 'OPEN', -- OPEN | HOLD | SOLD
  hold_user_id    BIGINT,
  hold_expires_at TIMESTAMP,
  UNIQUE (event_id, seat_no)
);

-- 미결제 만료 좌석 회수 워커용 인덱스
CREATE INDEX idx_seats_hold_expiry
  ON event_seats (status, hold_expires_at);

-- 핵심: 같은 좌석에 'CONFIRMED' 티켓은 물리적으로 딱 1장만 허용!
CREATE UNIQUE INDEX uq_active_reservation_seat
  ON reservations (seat_id)
  WHERE status = 'CONFIRMED';`,
        kidExplanation:
          '좌석표에 "같은 좌석 번호는 1칸만 존재한다(UNIQUE)"고 못 박아두고, 취소한 티켓은 다시 팔 수 있지만 "확정(CONFIRMED) 티켓은 절대 1장만!" 규칙을 DB에 걸어둡니다.',
        antiPatternWarning:
          '유니크 제약 없이 앱 코드 if (seat.status === "OPEN")만 믿으면 티켓 오픈 순간 100% 중복 발권 사고가 터집니다.',
      },
      {
        id: 'book-hold-sql',
        kind: 'TX',
        title: '2. 500명 동시 클릭 중 딱 1명만 5분 선점(HOLD) 성공하는 원자 SQL',
        purpose: '빈 좌석이거나 5분 만료가 지난 유령 선점 좌석을 단 1줄의 조건부 UPDATE로 안전하게 선점합니다.',
        sql: `-- 핵심: 빈 좌석(OPEN)이거나, 5분 만료된(hold_expires_at < NOW()) 좌석만 원자 선점!
UPDATE event_seats
SET status          = 'HOLD',
    hold_user_id    = :user_id,
    hold_expires_at = CURRENT_TIMESTAMP + INTERVAL '5 minutes'
WHERE id = :seat_id
  AND (
    status = 'OPEN'
    OR (status = 'HOLD' AND hold_expires_at < CURRENT_TIMESTAMP)
  );

-- affected_rows === 0 이면 즉시 409 "이미 다른 분이 선택 중인 좌석입니다" 반환!`,
        kidExplanation:
          '500명이 동시에 A-1 좌석을 눌러도 DB가 줄을 세워 딱 1명에게만 5분짜리 포스트잇을 붙여주고, 나머지 499명에겐 0.001초 만에 "이미 선택 중!"이라고 정중히 돌려보냅니다.',
        antiPatternWarning:
          '만료 조건(hold_expires_at < NOW())을 안 넣으면 회수 워커가 10초 늦게 돌 때 빈 좌석이 계속 잠겨 보입니다.',
      },
      {
        id: 'book-confirm-sql',
        kind: 'TX',
        title: '3. 결제 완료 시 소유자·만료시각 재검증 후 최종 발권(SOLD) 확정 SQL',
        purpose: '5분 만료 직후 결제가 들어온 경계 케이스를 잡아내 중복 발권을 막습니다.',
        sql: `BEGIN;

-- 반드시 "본인이 선점 중 + 아직 만료 전"인 좌석만 SOLD로 확정!
UPDATE event_seats
SET status = 'SOLD'
WHERE id = :seat_id
  AND status = 'HOLD'
  AND hold_user_id = :user_id
  AND hold_expires_at >= CURRENT_TIMESTAMP;

-- affected_rows === 0 이면 즉시 ROLLBACK 후 PG 자동 망취소(환불) 호출!
INSERT INTO reservations (id, seat_id, user_id, idempotency_key, status)
VALUES (:res_id, :seat_id, :user_id, :idem_key, 'CONFIRMED');

COMMIT;`,
        kidExplanation:
          '결제하고 돌아왔을 때 "아직 내 포스트잇이 붙어 있고 5분 안 지났는지" 마지막으로 1번 더 확인하고 도장을 찍습니다. 이미 시간이 지나 남에게 넘어갔다면 돈을 즉시 자동 환불합니다.',
        antiPatternWarning:
          'PG 승인만 보고 좌석 상태를 무조건 SOLD로 덮어쓰면, 5분 만료 후 새로 잡은 다음 손님 좌석을 뺏어버리는 대참사가 납니다.',
      },
    ],
    techStack: [
      {
        category: '대기열 · 입구 계층',
        recommended: '경량 Node.js/Go 대기열 서비스 + Redis (ZSET) + Cloudflare CDN',
        alternatives: '초기 소규모 예약은 별도 대기열 없이 API Rate Limit만',
        selectionCriteria:
          '대기열은 DB를 전혀 건드리지 않고 초당 수만 명의 "내 앞 대기 몇 명?" 폴링을 Redis 메모리만으로 처리해야 합니다.',
        avoidMistake: '대기열 순번을 RDBMS 테이블에 넣고 1초마다 COUNT(*)를 치면 대기열 때문에 DB가 먼저 죽습니다.',
      },
      {
        category: '예매 코어 DB',
        recommended: 'PostgreSQL 또는 MySQL (InnoDB · UNIQUE · 행 락)',
        alternatives: '단일 좌석 선점 1차 필터로 Redis SET NX EX 병행',
        selectionCriteria:
          '이중 발권 0%는 DB의 ACID 트랜잭션과 부분 유니크 인덱스(Partial Unique Index)가 가장 확실히 보장합니다.',
        avoidMistake: 'Redis 분산 락(SET NX)만 믿고 DB UNIQUE 제약을 빼면 Redis 장애·네트워크 지연 순간 이중 발권이 뚫립니다.',
      },
      {
        category: '만료 회수 · 알림 워커',
        recommended: '백그라운드 스케줄러(매 10~30초) + 결제 망취소 큐(SQS/BullMQ)',
        alternatives: '소규모는 조건부 UPDATE(lazy expiry) + 1분 크론잡만으로 충분',
        selectionCriteria:
          '미결제 좌석 회수와 경계 시간대 자동 망취소(환불)가 누락 없이 재시도되어야 하므로 영속 큐를 씁니다.',
        avoidMistake: 'Node.js 메모리 setTimeout(5분)으로 좌석 해제를 짜면 서버가 재배포될 때 5분 타이머가 전부 증발해 영구 잠금 좌석이 생깁니다!',
      },
    ],
    scalingPlaybook: {
      scaleUpSummary:
        '예매 Primary DB는 오픈 5분간 극한의 쓰기 경합이 몰리므로 이벤트 전에 고사양 CPU/IOPS로 미리 Scale-Up(Pre-Warming)하는 것이 정석입니다.',
      scaleOutSummary:
        '정적 대기 페이지(CDN) + 대기열 조회 서버 + 예매 API 서버는 오픈 15분 전에 미리 수십 대로 Scale-Out해 둡니다.',
      domainScaleStrategy:
        '티켓팅은 "트래픽이 1초 만에 1,000배 튀기 때문에" 반응형 오토스케일링(켜지는 데 3분 걸림)이 절대 못 따라갑니다. **사전 증설(Pre-Warming) + 가상 대기열로 DB 유입량 고정**이 유일한 해답입니다.',
      dbScalingOrder: [
        '1단계: 정적 공연 상세·좌석 배치도 이미지를 CDN에 올려 API/DB 부하 80% 제거',
        '2단계: 앞단 가상 대기열(Redis ZSET)로 예매 DB 동시 진입 인원을 초당 N명으로 고정',
        '3단계: Redis SET NX EX로 이미 잡힌 좌석의 중복 클릭 99%를 DB 도달 전에 튕겨내기',
        '4단계: 예매 Primary DB 사전 Scale-Up + 잔여석 조회는 1초 캐시/Read Replica 분리',
        '5단계: 초대형 공연 시 공연 ID(event_id)별로 예매 DB 인스턴스를 분리(샤딩)',
      ],
      bottleneckRecipes: [
        {
          symptom: '티켓 오픈 8시 정각 10초 만에 오토스케일링이 켜지기도 전에 서버 전부 502 다운',
          wrongReaction: '오토스케일 임계치를 CPU 70%에서 50%로만 낮춘다 (어차피 서버 켜지는 데 2분 걸림!)',
          rightPrescription: '오픈 15분 전 예약 스케줄로 서버·DB Pre-Warming + 앞단 가상 대기열로 유입 속도 고정',
          strategy: 'Async/Isolate',
        },
        {
          symptom: '인기 좌석 1칸에 2,000명이 동시 클릭해 DB 락 대기로 다른 좌석까지 느려짐',
          wrongReaction: 'DB Read Replica를 늘린다',
          rightPrescription: 'Redis `SET seat:{id} {user} NX EX 300`을 DB 앞단 1차 방패로 두어 1,999건을 0.5ms 만에 409 반환',
          strategy: 'DB/Cache',
        },
        {
          symptom: '서버 배포 직후 결제 포기된 좌석 수백 개가 5분이 지나도 안 풀림',
          wrongReaction: '서버를 재시작하지 말자고 합의한다',
          rightPrescription: '인메모리 setTimeout 폐기 → DB `hold_expires_at` 컬럼 + 조건부 UPDATE + 주기적 회수 워커로 전환',
          strategy: 'DB/Cache',
        },
      ],
    },
    devopsPlaybook: {
      zeroInfraHeadline: '티켓팅·예약 서비스의 DevOps는 평시가 아니라 "오픈 10분 전~오픈 후 10분(골든타임 20분)"을 견디는 리허설이 전부입니다!',
      zeroInfraSteps: [
        {
          level: 'STEP A · 맨땅 0→1 (소규모 예약)',
          title: 'Managed PaaS + Managed PostgreSQL + Cloudflare CDN',
          stack: 'Cloud Run/Railway + Supabase/RDS(UNIQUE·PITR) + Cloudflare WAF(매크로 차단)',
          why: '좌석표 이미지·공지 정적 페이지는 Cloudflare CDN이 0원으로 막아주고, DB의 UNIQUE 제약이 이중 예약을 100% 차단합니다.',
        },
        {
          level: 'STEP B · 인기 오픈 대비',
          title: 'k6 오픈 리허설 + 사전 스케일업(Pre-Warming) + Redis 대기열 분리',
          stack: 'Docker + GitHub Actions + ECS/ALB + Upstash/ElastiCache Redis + k6 부하테스트',
          why: '실제 오픈 전날 Staging에서 k6로 동시 1만 명 클릭을 미리 때려보고 DB 커넥션 풀·타임아웃 한계를 실측해야 합니다.',
        },
        {
          level: 'STEP C · 콘서트 대형 티켓팅',
          title: '대기열 전용 인프라 완전 격리 + 봇 탐지 + 자동 망취소 모니터링',
          stack: 'Terraform(이벤트별 임시 스케일) + Cloudflare Turnstile/Bot Guard + Grafana 실시간 잔여석/대기열 전광판',
          why: '오픈 30분만 서버를 20배로 키웠다가 매진 후 다시 1배로 줄여(Scheduled Scaling) 비용을 90% 아낍니다.',
        },
      ],
      cicdPipeline: [
        { stage: '1. Concurrency Test', toolExample: 'Vitest (100-Way Promise)', whatItChecks: '동일 좌석 100명 동시 선점 시 정확히 1명만 성공하는지 검증', failureAction: 'PR 머지 차단' },
        { stage: '2. Expiry & Refund Test', toolExample: 'Vitest + Mock PG', whatItChecks: '5분 만료 회수 + 만료 직후 결제 시 자동 망취소 검증', failureAction: '빌드 중단' },
        { stage: '3. k6 Open Rehearsal', toolExample: 'k6 Load Test (Staging)', whatItChecks: '오픈 스파이크 시 대기열 순번 정확도 & DB CPU < 70% 확인', failureAction: '오픈 전 튜닝 필수' },
        { stage: '4. Pre-Warm & Freeze', toolExample: 'Scheduled Scale-Out', whatItChecks: '오픈 1시간 전 배포 동결(Code Freeze) + 서버 사전 증설 완료', failureAction: '즉시 이전 안정본 유지' },
      ],
      environmentStrategy:
        '티켓 오픈 1시간 전부터는 운영 코드 배포를 동결(Code Freeze)합니다. 모든 긴급 조정(입장 속도 초당 N명 조절)은 재배포 없이 Redis 설정 값/Feature Flag로 실시간 조절합니다.',
      zeroDowntimeDbRule:
        '예매 오픈 당일엔 절대 DB 스키마 변경(ALTER TABLE)을 하지 않습니다. 좌석 데이터 시딩(INSERT)은 오픈 최소 2시간 전에 완료하고 인덱스가 정상 적용됐는지 EXPLAIN으로 확인합니다.',
      monitoringMetrics: [
        { metric: '중복 발권 / 망취소 실패 건수', threshold: '단 1건이라도 즉시 P1 경보', whyItMatters: '돈은 빠졌는데 티켓이 없거나 1좌석에 2명 발권은 즉시 대형 CS 사고입니다.' },
        { metric: '대기열 입장 처리율(명/초) & 대기열 길이', threshold: '입장률 급락 시 경보', whyItMatters: '예매 서버 부하에 맞춰 입장 속도를 실시간 조절(Throttle)하기 위한 핵심 계기판입니다.' },
        { metric: '좌석 선점 API P95 지연 & DB 락 대기', threshold: 'P95 > 400ms', whyItMatters: '대기열 입장 인원이 너무 많아 DB가 버거워지고 있다는 즉시 신호입니다.' },
      ],
      backupAndRollback:
        '오픈 직전 DB 수동 스냅샷 생성 + Multi-AZ PITR 활성화 + PG 망취소 실패 건은 별도 Dead Letter Queue(DLQ)에 보관해 100% 자동 재환불합니다.',
      domainSpecialRule:
        '티켓팅 DevOps 황금률: "오픈 15분 전 Pre-Warming + 오픈 1시간 전 Code Freeze + 대기열 입장 속도 실시간 조절 슬라이더(재배포 없이 제어)!"',
    },
  },
};

export const EXTRA_ARCHITECTURE_AND_PATTERNS: Record<ExtraDomainId, ArchitectureAndPatternsPack> = {
  'chat-sns': {
    recommendedStyleId: 'modular-monolith',
    recommendedReason:
      '초·중규모 채팅·SNS는 유저/팔로우/채팅방/피드가 밀접하게 연결되어 있어 Modular Monolith로 시작하되, WebSocket Gateway와 이미지/푸시 워커만 프로세스로 분리하는 구조가 가장 안정적입니다.',
    nextMigrationTrigger:
      '동시 소켓이 10만 개를 넘거나 피드 추천/검색 트래픽이 채팅 지연에 영향을 주기 시작하면 "실시간 메시징(Socket+PubSub)"과 "SNS 피드/추천"을 완전한 Event-Driven MSA로 분리합니다.',
    styleComparisons: ARCHITECTURE_STYLE_MATRIX,
    designPatterns: [
      {
        id: 'chat-cursor-pat',
        name: 'Cursor (Keyset) Pagination 패턴',
        category: '데이터/동시성 패턴',
        metaphor: '1쪽부터 세지 않고 책갈피(마지막 ID)에서 바로 다음 30줄 펼치기',
        whenToUse:
          '채팅방 과거 대화 불러오기, 인스타·스레드 무한스크롤처럼 데이터가 계속 쌓이고 실시간으로 새 글이 위에 추가될 때',
        beforeAfter:
          'Before: OFFSET 100000 → 3초 지연 + 글 중복 노출 | After: WHERE id < :cursor ORDER BY id DESC LIMIT 30 → 1페이지나 10만 페이지나 1ms 일정',
        avoidWhen: '관리자 페이지에서 "총 142페이지 중 37페이지로 바로 점프" 기능이 꼭 필요한 소규모 테이블',
        relatedStageId: 3,
      },
      {
        id: 'chat-fanout-pat',
        name: 'Hybrid Fan-out (Write + Read 병합) 패턴',
        category: '분산/복원력 패턴',
        metaphor: '친구 글은 우편함에 미리 꽂아두고, 팔로워 천만 연예인 글만 열 때 합쳐 보기',
        whenToUse:
          '팔로우 기반 피드에서 일반 유저의 빠른 읽기 성능과 인플루언서의 쓰기 폭탄(Celebrity Problem)을 동시에 해결해야 할 때',
        beforeAfter:
          'Before: 순수 Write Fan-out → 셀럽 글 1개에 1,000만 건 쓰기 폭발 | After: 일반=Write 푸시 + 셀럽=Read 병합으로 쓰기·읽기 모두 안정',
        avoidWhen: '팔로우 개념 없이 모두가 똑같은 "최신글 전체 게시판"만 보는 단순 커뮤니티',
        relatedStageId: 6,
      },
      {
        id: 'chat-presigned-pat',
        name: 'Claim-Check / Presigned URL 직통 업로드 패턴',
        category: '분산/복원력 패턴',
        metaphor: '무거운 짐(10MB 사진)은 안내데스크(API 서버)에 맡기지 않고 보관함(S3) 티켓만 받아 직접 넣기',
        whenToUse:
          '사진·영상·PDF 등 1MB 이상 파일을 업로드/다운로드할 때 API 서버 메모리와 대역폭 고갈을 막아야 할 때',
        beforeAfter:
          'Before: API 서버가 10MB 파일 중계 → 동시 50명 업로드에 서버 OOM | After: 서버는 500바이트 URL 티켓만 발급, 파일은 클라이언트↔S3 직통',
        avoidWhen: '10KB 미만의 아주 작은 텍스트/아이콘 설정 JSON 저장',
        relatedStageId: 1,
      },
      {
        id: 'chat-pubsub-pat',
        name: 'Pub/Sub + Idempotent Message 패턴',
        category: '분산/복원력 패턴',
        metaphor: '방 확성기로 멀티 서버에 방송하되, 같은 번호 편지는 1번만 저장',
        whenToUse:
          '채팅 서버가 2대 이상으로 Scale-Out되고, 모바일 재접속 시 메시지 중복 전송을 막아야 할 때',
        beforeAfter:
          'Before: 다른 서버 유저에게 실시간 전달 불가 + 중복 톡 3줄 도배 | After: Redis Pub/Sub 전파 + client_msg_id UNIQUE로 정확히 1줄 즉시 전달',
        avoidWhen: '실시간성이 전혀 필요 없는 이메일/공지사항 게시판',
        relatedStageId: 5,
      },
    ],
  },

  booking: {
    recommendedStyleId: 'modular-monolith',
    recommendedReason:
      '예매 코어(좌석 선점 → 결제 확정 → 발권)는 강한 ACID 트랜잭션과 UNIQUE 제약이 생명이므로 코어는 단일 RDBMS 기반 Modular Monolith(+ 코어 내부 Hexagonal)로 묶고, 앞단 "가상 대기열"만 완전히 독립된 경량 서비스로 떼어내는 것이 실무 정석입니다.',
    nextMigrationTrigger:
      '초대형 공연이 동시에 여러 개 열려 단일 DB 쓰기 한계에 닿으면 공연 ID(event_id)별로 예매 DB를 분리하고 결제·알림·티켓 QR 발행을 Event-Driven으로 분리합니다.',
    styleComparisons: ARCHITECTURE_STYLE_MATRIX,
    designPatterns: [
      {
        id: 'book-waiting-pat',
        name: 'Virtual Waiting Room (가상 대기열 · Peak Shaving) 패턴',
        category: '분산/복원력 패턴',
        metaphor: '20만 명이 한 번에 창구에 못 들어가게 밖에서 번호표 뽑고 100명씩만 입장',
        whenToUse:
          '티켓 오픈·수강신청·한정판 드롭처럼 특정 시각 1초 만에 DB 처리 한계의 100배 이상 트래픽이 몰릴 때',
        beforeAfter:
          'Before: 20만 요청 직격 → DB 1초 만에 사망, 아무도 예매 불가 | After: Redis ZSET 대기열이 초당 500명씩 입장 토큰 발급 → 안정적 완판',
        avoidWhen: '평시 트래픽이 잔잔하고 스파이크가 없는 일반 예약 서비스에 굳이 대기열 화면을 띄워 유저 이탈을 유발하는 경우',
        relatedStageId: 6,
      },
      {
        id: 'book-hold-ttl-pat',
        name: 'Lease / TTL Reservation State Machine 패턴',
        category: '데이터/동시성 패턴',
        metaphor: '좌석에 5분짜리 노란 포스트잇 붙이고, 안 사면 자동 회수',
        whenToUse:
          '좌석·객실·진료시간처럼 한정된 단일 자원을 "선택 → 결제 입력(수 분) → 확정" 2단계로 예약할 때',
        beforeAfter:
          'Before: 결제창에서 2명이 동시 결제 or 미결제 좌석 영구 잠금 | After: OPEN → HOLD(5분 TTL) → SOLD 상태머신 + 자동 회수로 유령 매진 0%',
        avoidWhen: '재고가 무한한 디지털 상품(전자책 다운로드 등)에 복잡한 선점 락을 거는 경우',
        relatedStageId: 4,
      },
      {
        id: 'book-two-tier-lock',
        name: '2-Tier Defense (Redis 1차 락 + DB UNIQUE 최후 방어선) 패턴',
        category: '데이터/동시성 패턴',
        metaphor: '입구에서 빠른 자물쇠(Redis)로 99% 걸러내고, 최종 금고(DB UNIQUE)로 100% 보장',
        whenToUse:
          '단일 인기 좌석에 수천 명이 동시 클릭해 DB 행 락 경합이 심해질 때 성능과 정합성 둘 다 잡아야 할 때',
        beforeAfter:
          'Before: DB만 쓰면 락 대기 폭주 / Redis만 쓰면 장애 시 이중 발권 | After: Redis SET NX EX로 99% 즉시 409 차단 + DB UNIQUE로 이중 발권 0% 보증',
        avoidWhen: '동시 클릭이 적은 소규모 예약 — 이땐 DB 조건부 UPDATE + UNIQUE만으로 충분합니다.',
        relatedStageId: 4,
      },
      {
        id: 'book-compensate',
        name: 'Compensating Transaction (자동 망취소 보상) 패턴',
        category: '분산/복원력 패턴',
        metaphor: '돈은 냈는데 5분 지나 좌석이 팔렸다면, 즉시 지갑에 돈을 돌려주는 자동 환불',
        whenToUse:
          '외부 PG 결제는 성공했지만 그 직전 5분 선점이 만료되어 좌석 확정이 실패하는 분산 경계 케이스를 안전하게 복구할 때',
        beforeAfter:
          'Before: 고객 통장에서 돈만 나가고 티켓은 없음(대형 CS) | After: 확정 실패 감지 즉시 PG 자동 망취소 API 호출 + DLQ 재시도로 무사고 복구',
        avoidWhen: '외부 결제 연동 없이 무료 선착순 신청만 받는 경우',
        relatedStageId: 5,
      },
    ],
  },
};
