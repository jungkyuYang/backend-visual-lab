export type FieldGuideTopicId =
  | 'mvc-arch'
  | 'gof-patterns'
  | 'orm-n1'
  | 'protocols'
  | 'auth-oauth'
  | 'ddd-dto';

export interface FieldGuideTopicMeta {
  id: FieldGuideTopicId;
  number: string;
  shortTitle: string;
  headline: string;
  kidQuestion: string;
}

export const FIELD_GUIDE_TOPICS: FieldGuideTopicMeta[] = [
  {
    id: 'mvc-arch',
    number: '01',
    shortTitle: 'MVC vs 3-Layer',
    headline: 'MVC 패턴이 정확히 뭐고, 왜 현대 백엔드는 3-Layer·Hexagonal로 나눌까?',
    kidQuestion: '학교·강의에서 맨날 듣는 MVC가 실무 API 서버에서는 어떻게 쓰이나요?',
  },
  {
    id: 'gof-patterns',
    number: '02',
    shortTitle: 'GoF 실전 6패턴',
    headline: '디자인 패턴 23개 다 외울 필요 없다 — 백엔드 실무 90%를 차지하는 핵심 6패턴',
    kidQuestion: '싱글톤·팩토리·전략·어댑터·프록시… 도대체 언제 뭘 써야 코드가 좋아지나요?',
  },
  {
    id: 'orm-n1',
    number: '03',
    shortTitle: 'ORM · N+1 함정',
    headline: 'ORM(Prisma·TypeORM) vs Query Builder(Drizzle) vs Raw SQL & 악명 높은 N+1 쿼리',
    kidQuestion: 'SQL 직접 안 짜고 ORM 쓰면 편하다는데, 왜 시니어들이 N+1 폭탄을 조심하라고 하나요?',
  },
  {
    id: 'protocols',
    number: '04',
    shortTitle: 'REST·gRPC·SSE·WS',
    headline: '통신 방식 5가지 총정리 — REST · GraphQL · gRPC · SSE · WebSocket 선정 기준',
    kidQuestion: 'ChatGPT 글자가 주르륵 나오는 건 WebSocket인가요, SSE인가요?',
  },
  {
    id: 'auth-oauth',
    number: '05',
    shortTitle: 'Session·JWT·OAuth',
    headline: '쿠키 세션 vs JWT vs 카카오·구글 소셜 로그인(OAuth 2.0 + PKCE) 완벽 구분',
    kidQuestion: '요즘 다 JWT 쓴다는데, 왜 은행이나 관리자 페이지는 아직도 Cookie-Session을 쓰나요?',
  },
  {
    id: 'ddd-dto',
    number: '06',
    shortTitle: 'DDD · DTO vs Entity',
    headline: 'DDD 핵심 3요소(Entity·VO·Aggregate)와 "절대 DB Entity를 API로 그대로 내보내지 마라"',
    kidQuestion: 'DB에서 꺼낸 user 객체를 그대로 return res.json(user)하면 왜 대형 보안 사고가 나나요?',
  },
];

export interface GofPatternCard {
  name: string;
  group: '생성' | '구조' | '행위';
  metaphor: string;
  realBackendUse: string;
  caution: string;
}

export const GOF_CORE_6: GofPatternCard[] = [
  {
    name: 'MVC (Model · View · Controller)',
    group: '구조',
    metaphor: '요리 재료/레시피(Model) · 접시 세팅(View) · 홀 매니저(Controller) 분업',
    realBackendUse:
      'Spring MVC, NestJS, Rails, Django의 뼈대. REST API 시대에는 View가 React로 나가고 Model이 Service + Repository(3-Layer)로 발전했습니다.',
    caution:
      'Controller 안에 SQL과 비즈니스 if문을 다 넣으면(Fat Controller) 테스트 불가능한 스파게티가 됩니다.',
  },
  {
    name: 'Strategy (전략 패턴)',
    group: '행위',
    metaphor: '결제 방식(카드·카카오페이·계좌이체) 칩만 갈아끼우기',
    realBackendUse:
      '할인 정책, 결제 수단, 알림 채널(SMS/이메일/푸시)처럼 if/else가 3개 이상 늘어나는 규칙을 인터페이스 구현체로 분리합니다.',
    caution: '조건이 1~2개뿐이고 바뀔 일도 없는데 인터페이스를 5개 만들면 오히려 코드가 읽기 어려워집니다.',
  },
  {
    name: 'Adapter (어댑터 패턴)',
    group: '구조',
    metaphor: '110V 돼지코 변환기 — 외부 API 모양이 달라도 내 코드는 똑같이 호출',
    realBackendUse:
      '토스페이먼츠 ↔ 나이스페이 PG 교체, SQLite ↔ PostgreSQL Repository 교체(Stage 7의 핵심!).',
    caution: '외부 라이브러리를 절대 교체할 일이 없는 단순 유틸까지 무조건 감싸면 유지보수 레이어만 늘어납니다.',
  },
  {
    name: 'Decorator / Proxy (미들웨어 패턴)',
    group: '구조',
    metaphor: '택배 상자(핵심 로직)는 안 건드리고 겉에 뽁뽁이(로깅·인증·캐시)만 감싸기',
    realBackendUse:
      'Express/Hono 미들웨어, Spring AOP(@Transactional, @Cacheable), Request-ID 로깅, Rate Limiting, JWT 인증 검사.',
    caution: '미들웨어/프록시가 10겹 쌓이면 실행 순서 추적과 디버깅이 어려워지므로 횡단 관심사(인증·로그·트랜잭션)에만 씁니다.',
  },
  {
    name: 'Factory (팩토리 패턴)',
    group: '생성',
    metaphor: '주문서("VIP 쿠폰")만 넘기면 알맞은 객체를 조립해서 꺼내주는 자판기',
    realBackendUse:
      '환경 변수(STORAGE=sqlite|memory)에 따라 Repository를 조립하거나, 결제 수단 코드에 맞는 PG 클라이언트를 생성할 때 씁니다.',
    caution: '단순 `new User()`로 충분한 곳에 `UserFactoryBuilder` 같은 3단 추상화를 만들지 마세요.',
  },
  {
    name: 'Singleton (싱글톤 패턴 — 주의!)',
    group: '생성',
    metaphor: '식당 전체가 공용으로 쓰는 딱 1개의 정수기(DB 커넥션 풀)',
    realBackendUse:
      'DB Connection Pool, Redis Client, 설정 객체처럼 무겁고 앱 전체에 1개만 있어야 하는 리소스에 사용합니다.',
    caution:
      '⚠️ 절대 유저별 상태(로그인 유저 ID, 장바구니)를 싱글톤 변수에 저장하지 마세요! A 유저 데이터가 B 유저에게 노출되는 최악의 동시성 보안 사고가 납니다.',
  },
];

export const ORM_COMPARISON = [
  {
    tool: 'ORM (Prisma · TypeORM · JPA/Hibernate)',
    metaphor: '자동 변속기 자동차 — 빠르고 편하지만 엔진 내부가 가려짐',
    pros: '생산성 최상, 타입 자동 생성, 마이그레이션 편리, CRUD 코드량 70% 감소',
    cons: '복잡한 집계/락 쿼리가 어렵고, 초보자가 연관관계 조회 시 N+1 쿼리 폭탄을 쉽게 터뜨림',
    pickWhen: '대부분의 스타트업·쇼핑몰·SaaS 기본 CRUD (80% 구간)',
  },
  {
    tool: 'Type-Safe Query Builder (Drizzle · Kysely · QueryDSL)',
    metaphor: 'SQL을 타입 안전하게 써주는 스마트 레고 블록',
    pros: '실행되는 SQL이 코드와 1:1로 투명해 N+1 실수가 적고, 컴파일 타임에 컬럼 오타를 바로 잡음',
    cons: 'ORM의 자동 변경 감지(Dirty Checking) 같은 편의 기능은 직접 제어해야 함',
    pickWhen: 'SQL 성능 제어가 중요하면서도 TypeScript/Java 타입 안전성을 포기할 수 없을 때 (최근 실무 대세!)',
  },
  {
    tool: 'Raw SQL (node:sqlite · pg · MyBatis)',
    metaphor: '수동 변속기 레이싱카 — DB 엔진의 100% 성능을 직접 제어',
    pros: 'SKIP LOCKED, CTE, 윈도우 함수, 튜닝 힌트, EXPLAIN 최적화를 제약 없이 100% 사용',
    cons: '반복적인 매핑 코드가 늘어나고 문자열 조립 시 SQL Injection 주의(무조건 Parameterized `?` 사용!)',
    pickWhen: '초고속 정산 배치, 복잡한 통계 리포트, 극한 동시성 락 튜닝 (20% 핵심 병목 구간)',
  },
];

export const AUTH_COMPARISON = [
  {
    method: 'Cookie + Server Session (Redis 세션)',
    metaphor: '식당 옷 보관 번호표 — 번호만 손님이 들고 진짜 정보는 카운터(Redis)에 보관',
    strength: '관리자가 버튼 1번으로 해킹 계정을 "즉시 강제 로그아웃" 시킬 수 있음! 탈취 대응 최강.',
    weakness: '매 요청마다 세션 저장소(Redis)를 조회해야 하고, 모바일 네이티브/멀티 도메인 쿠키 공유가 까다로움.',
    bestFor: '은행, 어드민 백오피스, 사내 시스템, 즉각적인 세션 무효화가 필수인 웹 서비스',
  },
  {
    method: 'JWT (Access 5~15분 + Refresh Rotation)',
    metaphor: '위조 방지 도장이 찍힌 놀이공원 3초 팔찌 + 1회용 교환권 (Stage 2)',
    strength: 'DB/Redis 안 물어보고 서명만으로 검증(Stateless) → MSA·모바일 앱·수평 확장에 매우 유리.',
    weakness: '한 번 발급한 Access Token은 만료 전까지 강제 취소가 어려우므로 반드시 수명을 짧게(5~15분) 잡아야 함.',
    bestFor: '모바일 앱 + 웹 동시 지원, MSA 여러 서비스 간 인증 전파, 대규모 트래픽 API',
  },
  {
    method: 'OAuth 2.0 + OIDC (+ PKCE)',
    metaphor: '"신분증은 카카오/구글이 확인해줄 테니, 우리 가게는 확인 도장(인가 코드)만 믿고 입장시켜!"',
    strength: '우리가 유저 비밀번호를 직접 저장·해킹 책임지지 않아도 되고, 3초 만에 가입 전환율이 2배 이상 올라감.',
    weakness: '프론트가 바로 토큰을 받으면 탈취 위험! 반드시 Authorization Code + PKCE 흐름으로 백엔드가 안전하게 교환해야 함.',
    bestFor: '카카오·구글·네이버·애플 소셜 로그인 및 외부 서비스(GitHub/Google Calendar) 권한 위임',
  },
];
