import type { DomainEngineeringPack, DomainId } from './types.js';

export const ENGINEERING_PACKS: Record<
  Exclude<DomainId, 'chat-sns' | 'booking'>,
  Omit<DomainEngineeringPack, 'architectureAndPatterns' | 'quiz'>
> = {
  ecommerce: {
    erdTables: [
      {
        id: 'products',
        tableName: 'products',
        roleLabel: '상품 카탈로그 · 재고',
        x: 34,
        y: 22,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'category_id', type: 'INT', key: 'IDX' },
          { name: 'price_krw', type: 'INT' },
          { name: 'stock', type: 'INT CHECK>=0' },
        ],
      },
      {
        id: 'orders',
        tableName: 'orders',
        roleLabel: '주문 헤더 · 상태머신',
        x: 526,
        y: 22,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'user_id', type: 'BIGINT', key: 'IDX' },
          { name: 'status', type: 'PENDING|PAID' },
          { name: 'total_krw', type: 'INT' },
        ],
      },
      {
        id: 'order_items',
        tableName: 'order_items',
        roleLabel: '주문 상세 (당시 가격 스냅샷)',
        x: 34,
        y: 174,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'order_id', type: 'BIGINT', key: 'FK' },
          { name: 'product_id', type: 'BIGINT', key: 'FK' },
          { name: 'unit_price_snap', type: 'INT' },
        ],
      },
      {
        id: 'payments',
        tableName: 'payments',
        roleLabel: 'PG 결제 · 중복방지 원장',
        x: 526,
        y: 174,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'order_id', type: 'BIGINT', key: 'FK' },
          { name: 'idempotency_key', type: 'VARCHAR', key: 'UQ' },
          { name: 'pg_tx_id', type: 'VARCHAR', key: 'UQ' },
        ],
      },
    ],
    erdRelations: [
      { id: 'r1', fromTableId: 'products', toTableId: 'order_items', cardinality: '1:N', label: '상품 1 : 주문항목 N' },
      { id: 'r2', fromTableId: 'orders', toTableId: 'order_items', cardinality: '1:N', label: '주문 1 : 항목 N' },
      { id: 'r3', fromTableId: 'orders', toTableId: 'payments', cardinality: '1:1', label: '주문 1 : 결제 1' },
    ],
    sqlExamples: [
      {
        id: 'eco-ddl',
        kind: 'DDL',
        title: '1. 마이너스 재고를 물리적으로 막는 테이블 + 복합 인덱스 DDL',
        purpose: '재고 CHECK 제약조건과 카테고리+가격 정렬용 복합 인덱스를 스키마에 고정합니다.',
        sql: `CREATE TABLE products (
  id          BIGINT PRIMARY KEY,
  name        VARCHAR(200) NOT NULL,
  category_id INT NOT NULL,
  price_krw   INT NOT NULL CHECK (price_krw >= 0),
  stock       INT NOT NULL CHECK (stock >= 0)
);

-- "카테고리별 최저가 정렬" 100만 행 풀스캔 방지 복합 인덱스
CREATE INDEX idx_products_cat_price
  ON products (category_id, price_krw ASC);`,
        kidExplanation:
          '창고 장부 맨 위에 "재고는 절대 0보다 작아질 수 없다(CHECK)"고 빨간 펜으로 규칙을 박아두고, 책 맨 앞에 "카테고리 → 가격순" 목차(INDEX)를 만들어 두는 것입니다.',
        antiPatternWarning:
          '가격을 FLOAT로 쓰거나 CHECK 제약 없이 앱 코드 if (stock > 0)만 믿으면 동시 접속 순간 재고 -3개 사고가 납니다.',
      },
      {
        id: 'eco-atomic-stock',
        kind: 'TX',
        title: '2. 선착순 타임딜 원자적 재고 차감 SQL (Race Condition 차단)',
        purpose: 'SELECT 후 UPDATE로 쪼개지 않고, 조건 검사와 차감을 DB의 단일 원자 SQL로 묶습니다.',
        sql: `BEGIN;

-- 핵심: 읽고(WHERE stock >= ?) 빼기(stock - ?)를 1줄로 원자 실행!
UPDATE products
SET stock = stock - :qty
WHERE id = :product_id
  AND stock >= :qty;

-- 앱 코드에서 affected_rows === 0 이면 즉시 ROLLBACK & 409 품절 반환!
INSERT INTO orders (id, user_id, status, total_krw)
VALUES (:order_id, :user_id, 'PENDING', :verified_total_krw);

COMMIT;`,
        kidExplanation:
          '점원이 "재고 확인 → 손님 대화 → 재고 빼기"로 시간을 끌면 두 손님이 마지막 1개를 같이 삽니다. "재고가 1개 이상일 때만 바로 1개 빼라!"를 한 호흡에 처리하는 마법의 한 줄입니다.',
        antiPatternWarning:
          'SELECT stock FROM products로 먼저 꺼내 JS 변수에서 stock - 1 계산 후 UPDATE하면 100% 초과 판매 버그가 납니다.',
      },
      {
        id: 'eco-price-join',
        kind: 'QUERY',
        title: '3. 주문 영수증 조회 SQL (구매 당시 스냅샷 가격 보존)',
        purpose: '상품 가격이 나중에 올라도 고객의 과거 주문 영수증 금액이 변하지 않도록 조회합니다.',
        sql: `SELECT
  o.id AS order_id,
  o.status,
  p.name AS current_product_name,
  oi.unit_price_snap AS paid_unit_price, -- 현재 p.price_krw가 아닌 스냅샷!
  oi.qty,
  (oi.unit_price_snap * oi.qty) AS line_total
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
JOIN products p     ON p.id = oi.product_id
WHERE o.user_id = :user_id
ORDER BY o.id DESC
LIMIT 20;`,
        kidExplanation:
          '어제 1,000원에 산 과자가 오늘 1,500원으로 올랐다고 어제 영수증이 1,500원으로 바뀌면 안 되죠! 그래서 order_items에 당시 가격을 복사해 두고 그 값을 읽습니다.',
        antiPatternWarning:
          '영수증 화면에서 products.price_krw를 직접 JOIN해 보여주면 상품 가격 인상 시 모든 과거 매출·환불 금액이 틀어집니다.',
      },
    ],
    techStack: [
      {
        category: '백엔드 런타임 / 프레임워크',
        recommended: 'TypeScript (NestJS / Hono) 또는 Java/Kotlin (Spring Boot)',
        alternatives: 'Python (FastAPI), Go (Gin)',
        selectionCriteria:
          '프론트와 같은 TS로 빠른 MVP 출시면 Node/TS, 대규모 결제·정산 팀 협업과 엄격한 트랜잭션 생태계면 Spring Boot를 선택합니다.',
        avoidMistake: '팀원이 아무도 모르는 언어를 "요즘 힙하다"는 이유로 고르면 장애 날 때 새벽에 못 고칩니다.',
      },
      {
        category: '메인 데이터베이스 (Primary DB)',
        recommended: 'PostgreSQL 또는 MySQL (InnoDB)',
        alternatives: '초기 프로토타입은 SQLite (WAL 모드)',
        selectionCriteria:
          '상품·주문·재고·결제는 테이블 간 관계(FK)와 강한 트랜잭션(ACID 락)이 필수이므로 반드시 RDBMS를 씁니다.',
        avoidMistake: '주문/재고처럼 돈과 수량이 얽힌 핵심 데이터를 NoSQL(MongoDB)에 넣으면 다중 문서 트랜잭션과 정산 쿼리가 지옥이 됩니다.',
      },
      {
        category: '캐시 · 대기열 · 검색 보조',
        recommended: 'Redis (상품 캐시·대기열) → 성장 시 OpenSearch/Elasticsearch',
        alternatives: '트래픽 작을 땐 DB 인덱스 + 인메모리 LRU만으로 충분',
        selectionCriteria:
          '읽기 95% 상품 상세/목록은 Redis 캐시로 DB를 보호하고, 초성/형태소 전문 검색이 필요해질 때만 검색엔진을 추가합니다.',
        avoidMistake: '상품 500개인데 처음부터 Elasticsearch 클러스터를 띄우면 DB 동기화 버그와 서버비만 늘어납니다.',
      },
    ],
    scalingPlaybook: {
      scaleUpSummary:
        '서버 사양을 키우는 것 (예: 2코어 4GB → 8코어 32GB). 코드 수정 0줄, 5분 만에 적용 가능! 특히 RDBMS Primary DB는 수평 분할(샤딩)이 어렵기 때문에 DB는 먼저 Scale-Up이 정석입니다.',
      scaleOutSummary:
        '같은 서버를 여러 대 늘리는 것 (예: 2코어 서버 1대 → 4대 + Load Balancer). 한 대가 죽어도 서비스가 살아남고 트래픽에 따라 자동 증설(Auto Scaling)이 가능합니다.',
      domainScaleStrategy:
        '쇼핑몰은 "읽기(상품 조회) 95%"이므로 앱 서버는 Stateless로 Scale-Out하고, DB는 Scale-Up + Redis 캐시 + Read Replica로 읽기를 떼어내는 것이 가장 가성비가 좋습니다.',
      dbScalingOrder: [
        '1단계: 슬로우 쿼리 튜닝 & 복합 B-Tree 인덱스 추가 (비용 0원, 효과 100배)',
        '2단계: 인기 상품·카테고리 Redis 캐시 + Singleflight 적용',
        '3단계: Primary DB Scale-Up (CPU/RAM/SSD IOPS 증설)',
        '4단계: Read Replica(읽기 복제본) 분리 — 조회는 Replica, 주문/재고는 Primary',
        '5단계: 타임딜 전용 대기열 + 주문 비동기 큐(Kafka/SQS)로 쓰기 폭주 평탄화',
      ],
      bottleneckRecipes: [
        {
          symptom: 'DB CPU 95%인데 앱 서버 CPU는 15%뿐',
          wrongReaction: '앱 서버를 2대에서 10대로 늘린다 (DB 연결만 늘어나서 DB가 더 빨리 죽음!)',
          rightPrescription: 'EXPLAIN으로 풀스캔 인덱스 잡기 → 인기 상품 Redis 캐시 → Read Replica 추가',
          strategy: 'DB/Cache',
        },
        {
          symptom: '앱 서버 CPU 90%, DB CPU는 20%로 여유로움',
          wrongReaction: 'DB 사양만 비싼 걸로 올린다',
          rightPrescription: '세션이 외부(JWT/Redis)에 있는지 확인 후 Load Balancer 뒤에 앱 서버 Scale-Out',
          strategy: 'Scale-Out',
        },
        {
          symptom: '타임딜 12시 정각에 특정 상품 1개의 재고 락 경합으로 타임아웃',
          wrongReaction: 'DB Read Replica를 10대 늘린다 (쓰기 락은 Primary 1대에 몰림!)',
          rightPrescription: 'Edge Rate Limit 대기열 + Redis 재고 선차감 후 비동기 주문 확정',
          strategy: 'Async/Isolate',
        },
      ],
    },
    devopsPlaybook: {
      zeroInfraHeadline: '운영 환경이 아예 없는 맨땅 쇼핑몰? 리눅스 직접 만지지 말고 Managed PaaS + Managed DB로 1시간 만에 안전하게 시작하세요!',
      zeroInfraSteps: [
        {
          level: 'STEP A · 맨땅 0→1 (혼자/초기)',
          title: 'Managed PaaS + Managed PostgreSQL + Cloudflare',
          stack: 'Vercel/Cloudflare Pages(웹) + Render/Railway/Cloud Run(API) + Supabase/RDS(DB)',
          why: 'SSL 인증서·자동 백업·로그·재시작을 플랫폼이 대신 해줍니다. 처음부터 EC2에 Nginx·Postgres 직접 깔다 보안 구멍 뚫리는 실수를 막습니다.',
        },
        {
          level: 'STEP B · 팀 성장기 (월 매출 발생)',
          title: 'Docker 표준화 + GitHub Actions CI/CD + 무중단 배포',
          stack: 'Dockerfile + GitHub Actions(테스트→빌드→배포) + AWS ECS/ALB + ElastiCache(Redis)',
          why: '"내 컴퓨터에선 됐는데요"를 없애고, PR마다 재고·결제 통합 테스트를 통과해야만 운영 서버에 무중단(Rolling/Blue-Green) 배포됩니다.',
        },
        {
          level: 'STEP C · 타임딜 대비 (대규모)',
          title: 'IaC(Terraform) + 사전 부하테스트(k6) + 오토스케일 Warm-up',
          stack: 'Terraform + k6 부하테스트 + CloudWatch/Datadog 알람 + WAF 봇 차단',
          why: '오토스케일링은 서버 켜지는 데 2~3분 걸립니다. 정오 12시 타임딜이면 11시 45분에 미리 서버를 늘려두는(Pre-Warming) 운영 절차가 필수입니다.',
        },
      ],
      cicdPipeline: [
        { stage: '1. Commit / PR', toolExample: 'GitHub PR', whatItChecks: 'ESLint · strict TypeScript · 비밀키 유출 스캔', failureAction: 'PR 머지 자동 차단' },
        { stage: '2. Test & Migration', toolExample: 'GitHub Actions + Vitest', whatItChecks: '재고 락/결제 멱등성 테스트 + DB 마이그레이션 드라이런', failureAction: '빌드 중단 & 슬랙 알림' },
        { stage: '3. Container Build', toolExample: 'Docker Registry', whatItChecks: '불변 이미지 생성 (버전 태그 고정)', failureAction: '이전 정상 이미지 유지' },
        { stage: '4. Staging 검증', toolExample: 'Staging 환경', whatItChecks: 'PG 테스트 키로 결제 E2E 스모크 테스트', failureAction: '운영 배포 승인 보류' },
        { stage: '5. Prod 무중단 배포', toolExample: 'Blue-Green / Rolling', whatItChecks: '/api/health 200 OK 확인 후 트래픽 전환', failureAction: '30초 내 이전 버전 자동 롤백' },
      ],
      environmentStrategy:
        'Local(개발자 PC) / Staging(운영과 동일한 구조·테스트 PG키) / Production(실제 고객·실제 PG키) 3환경을 DB와 시크릿 키(.env)까지 완전히 분리합니다. 운영 .env는 Git에 절대 올리지 않고 Secret Manager에 보관합니다.',
      zeroDowntimeDbRule:
        'Expand & Contract 패턴: 컬럼 이름을 바로 바꾸거나 삭제하면 배포 중 구버전 서버가 SQL 에러를 뿜습니다. ① 새 컬럼 추가 → ② 양쪽 다 쓰기 배포 → ③ 데이터 이관 → ④ 구 컬럼 읽는 코드 제거 후 삭제 순서로 무중단 변경합니다.',
      monitoringMetrics: [
        { metric: '5xx 에러율 & 결제 승인 실패율', threshold: '1% 초과 시 즉시 경보', whyItMatters: '결제 API가 5분만 죽어도 매출 손실과 CS 폭탄이 직결됩니다.' },
        { metric: '주문 API P95 응답시간', threshold: '500ms 초과 지속', whyItMatters: '평균(Avg)은 정상처럼 보여도 상위 5% 유저가 락 대기로 이탈하고 있다는 신호입니다.' },
        { metric: 'DB 커넥션 풀 사용률 & CPU', threshold: '80% 초과', whyItMatters: '커넥션 풀이 100% 차면 쇼핑몰 전체가 연쇄 타임아웃으로 멈춥니다.' },
      ],
      backupAndRollback:
        'Managed DB 자동 일일 스냅샷 + 시점 복구(PITR, 5분 단위 롤백 가능) 활성화. 분기 1회 스테이징 DB에 실제 백업 복구 리허설을 돌려 복구 가능성을 검증합니다.',
      domainSpecialRule:
        '쇼핑몰 DevOps 핵심: 대규모 타임딜 15분 전 서버 Pre-Warming + k6 부하테스트 사전 검증 + 매크로 구매 봇 차단(WAF/Rate Limit)을 반드시 체크리스트로 고정합니다.',
    },
  },

  payment: {
    erdTables: [
      {
        id: 'accounts',
        tableName: 'accounts',
        roleLabel: '계좌 · 잔액 스냅샷',
        x: 34,
        y: 22,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'owner_id', type: 'BIGINT', key: 'IDX' },
          { name: 'currency', type: 'CHAR(3)' },
          { name: 'balance_krw', type: 'BIGINT >=0' },
        ],
      },
      {
        id: 'ledger_entries',
        tableName: 'ledger_entries',
        roleLabel: '복식부기 원장 (UPDATE 금지)',
        x: 526,
        y: 22,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'tx_group_id', type: 'UUID', key: 'IDX' },
          { name: 'account_id', type: 'BIGINT', key: 'FK' },
          { name: 'signed_amt', type: 'BIGINT (+ / -)' },
        ],
      },
      {
        id: 'idempotency_keys',
        tableName: 'idempotency_keys',
        roleLabel: '중복 요청 영수증 캐시',
        x: 34,
        y: 174,
        columns: [
          { name: 'key', type: 'VARCHAR', key: 'PK' },
          { name: 'req_hash', type: 'CHAR(64)' },
          { name: 'status_code', type: 'INT' },
          { name: 'response_json', type: 'TEXT' },
        ],
      },
      {
        id: 'payment_outbox',
        tableName: 'payment_outbox',
        roleLabel: '외부 PG·정산 유실 방지 큐',
        x: 526,
        y: 174,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'tx_group_id', type: 'UUID', key: 'FK' },
          { name: 'status', type: 'NEW|SENT' },
          { name: 'retry_count', type: 'INT' },
        ],
      },
    ],
    erdRelations: [
      { id: 'p1', fromTableId: 'accounts', toTableId: 'ledger_entries', cardinality: '1:N', label: '계좌 1 : 불변 분개 N' },
      { id: 'p2', fromTableId: 'ledger_entries', toTableId: 'payment_outbox', cardinality: 'ASYNC', label: '동일 Tx Outbox 발행' },
      { id: 'p3', fromTableId: 'idempotency_keys', toTableId: 'accounts', cardinality: '1:1', label: '중복 실행 1회 보장' },
    ],
    sqlExamples: [
      {
        id: 'pay-ddl',
        kind: 'DDL',
        title: '1. 복식부기 원장 + 멱등키 테이블 DDL (정수 BIGINT 필수)',
        purpose: '소수점 오차를 원천 봉쇄하고, 모든 돈의 이동을 불변 이력으로 남깁니다.',
        sql: `CREATE TABLE accounts (
  id          BIGINT PRIMARY KEY,
  owner_id    BIGINT NOT NULL,
  currency    CHAR(3) NOT NULL DEFAULT 'KRW',
  balance_krw BIGINT NOT NULL CHECK (balance_krw >= 0)
);

-- Append-Only 원장: 이 테이블에는 UPDATE/DELETE 권한 자체를 주지 않습니다!
CREATE TABLE ledger_entries (
  id          BIGINT PRIMARY KEY,
  tx_group_id UUID NOT NULL,
  account_id  BIGINT NOT NULL REFERENCES accounts(id),
  signed_amt  BIGINT NOT NULL CHECK (signed_amt <> 0), -- 출금 -, 입금 +
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_ledger_tx_group ON ledger_entries (tx_group_id);`,
        kidExplanation:
          '연필로 잔액을 지우고 고치면 나중에 돈이 어디로 갔는지 못 찾습니다. 볼펜으로만 적는 ledger_entries에 "A계좌 -10,000원, B계좌 +10,000원"을 항상 짝으로 적는 구조입니다.',
        antiPatternWarning:
          'balance 컬럼만 UPDATE하고 원장을 안 남기거나, 금액에 FLOAT/DOUBLE을 쓰면 세무·정산 감사에서 100% 탈락합니다.',
      },
      {
        id: 'pay-transfer-tx',
        kind: 'TX',
        title: '2. 데드락(Deadlock) 없는 계좌 이체 + 복식부기 트랜잭션 SQL',
        purpose: '두 계좌를 항상 ID 오름차순으로 락 잡아 교착상태를 막고, 원장 2줄을 원자 기록합니다.',
        sql: `BEGIN;

-- 1) Deadlock 방지: A->B와 B->A가 동시에 와도 항상 작은 ID부터 락!
SELECT id, balance_krw
FROM accounts
WHERE id IN (:from_id, :to_id)
ORDER BY id ASC
FOR UPDATE;

-- 2) 출금 계좌 잔액 검증 & 차감 + 입금 계좌 증액
UPDATE accounts SET balance_krw = balance_krw - :amt
 WHERE id = :from_id AND balance_krw >= :amt;
UPDATE accounts SET balance_krw = balance_krw + :amt
 WHERE id = :to_id;

-- 3) 복식부기 원장 2줄 (합계 = 0) + Outbox 동시 커밋
INSERT INTO ledger_entries (id, tx_group_id, account_id, signed_amt)
VALUES (:id1, :tx_uuid, :from_id, -:amt),
       (:id2, :tx_uuid, :to_id,    :amt);

COMMIT;`,
        kidExplanation:
          '철수가 영희한테, 영희가 철수한테 동시에 돈을 보낼 때 서로 상대방 통장을 기다리다 영원히 멈출 수 있습니다(데드락). "무조건 번호 작은 계좌부터 잠그기!" 규칙 하나로 멈춤을 완벽히 막습니다.',
        antiPatternWarning:
          '이 트랜잭션 안에서 외부 은행 HTTP API(3초 소요)를 호출하면 락이 3초간 잡혀 전체 결제 서버가 마비됩니다.',
      },
      {
        id: 'pay-reconcile',
        kind: 'OPS',
        title: '3. 매일 새벽 1원 오차 자동 감사 SQL (정산 대사 쿼리)',
        purpose: '모든 거래 그룹의 차변+대변 합계가 정확히 0원인지 자동 검증합니다.',
        sql: `-- 결과가 0건이어야 정상! 1건이라도 나오면 즉시 긴급 경보(P1) 발송
SELECT
  tx_group_id,
  SUM(signed_amt) AS imbalance_krw,
  COUNT(*) AS entry_count
FROM ledger_entries
WHERE created_at >= CURRENT_DATE - INTERVAL '1 day'
GROUP BY tx_group_id
HAVING SUM(signed_amt) <> 0;`,
        kidExplanation:
          '은행 마감 후 "오늘 나간 돈(-)과 들어온 돈(+)을 다 더해서 정확히 0원이 맞는지" 매일 밤 자동으로 검사하는 감사관 SQL입니다.',
        antiPatternWarning:
          '정산 대사(Reconciliation) 없이 운영하면 PG사 수수료·부분 취소 불일치가 몇 달 쌓여서 수천만 원 사고로 커집니다.',
      },
    ],
    techStack: [
      {
        category: '백엔드 언어 · 프레임워크',
        recommended: 'Java/Kotlin (Spring Boot) 또는 TypeScript (strict + Zod)',
        alternatives: 'Go (정밀 Decimal 라이브러리 활용)',
        selectionCriteria:
          '금융/결제는 컴파일 타임 타입 안전성, 선언적 트랜잭션 관리, 정밀 정수/BigDecimal 처리, 성숙한 보안 라이브러리가 최우선 기준입니다.',
        avoidMistake: '동적 타이핑 언어에서 금액을 문자열·숫자 섞어 쓰다 "1000" + "500" = "1000500" 버그를 만드는 실수를 피하세요.',
      },
      {
        category: '원장 데이터베이스',
        recommended: 'PostgreSQL 또는 MySQL (InnoDB · ACID · 행 락)',
        alternatives: '글로벌 대형 금융은 CockroachDB / Spanner',
        selectionCriteria:
          '원장은 무조건 강한 일관성(Strong Consistency), ACID 트랜잭션, CHECK 제약, 시점 복구(PITR)가 검증된 RDBMS를 선택합니다.',
        avoidMistake: '결제 원장에 Eventual Consistency(최종 일관성) NoSQL을 메인으로 쓰면 잔액 이중 출금을 막기 극도로 어렵습니다.',
      },
      {
        category: '멱등성 캐시 · 비동기 정산',
        recommended: 'DB 멱등 테이블(+Redis In-Flight Lock) + DB Outbox / Kafka',
        alternatives: '초기엔 PostgreSQL 한 대로 원장+멱등키+Outbox 모두 처리 가능',
        selectionCriteria:
          '결제에서는 "빠른 응답"보다 "단 1건도 유실·중복되지 않음"이 우선이므로 영구 저장되는 DB 테이블을 진실의 원천(Source of Truth)으로 둡니다.',
        avoidMistake: '멱등키를 영속성 없는 Redis 메모리에만 저장하면 Redis 재시작 순간 중복 결제가 그대로 뚫립니다.',
      },
    ],
    scalingPlaybook: {
      scaleUpSummary:
        '결제 원장 DB는 1단계로 가장 먼저 고성능 NVMe SSD + 고메모리 장비로 Scale-Up합니다. 단일 ACID 트랜잭션 성능을 가장 안전하게 끌어올리는 방법입니다.',
      scaleOutSummary:
        '결제 API 서버와 외부 PG 호출 워커는 Stateless로 Scale-Out해 외부 지연(3초)을 여러 워커가 나눠 흡수하게 합니다.',
      domainScaleStrategy:
        '결제 시스템은 "DB 트랜잭션 시간 최소화(10ms 이하)"가 최고의 확장입니다. 외부 PG 통신을 트랜잭션 밖으로 빼는 것만으로 같은 DB로 처리량이 20배 늘어납니다.',
      dbScalingOrder: [
        '1단계: 외부 PG 호출을 DB 트랜잭션 밖으로 분리 (락 점유 시간 3000ms → 5ms)',
        '2단계: 원장 테이블 월별/연별 파티셔닝(Partitioning) — 오래된 이력 분리',
        '3단계: Primary DB Scale-Up + 동기식 Standby(Multi-AZ 장애 시 데이터 유실 0)',
        '4단계: 조회/정산 리포트 쿼리는 전부 Read Replica로 분리',
        '5단계: 초대형 금융 시 계좌 ID 기준 수평 샤딩(Sharding)',
      ],
      bottleneckRecipes: [
        {
          symptom: '외부 카드사 응답이 4초로 느려지자 우리 사이트 전체가 504 타임아웃',
          wrongReaction: 'DB CPU를 Scale-Up한다',
          rightPrescription: 'PG 호출에 3초 타임아웃 + 서킷 브레이커 + 트랜잭션 밖 비동기 처리로 전환',
          strategy: 'Async/Isolate',
        },
        {
          symptom: 'ledger_entries가 5억 행이 넘어가며 거래내역 조회가 느려짐',
          wrongReaction: '옛날 원장 데이터를 DELETE한다 (법적·감사 사고!)',
          rightPrescription: 'created_at 기준 월별 파티셔닝 + (account_id, created_at DESC) 복합 인덱스 + Read Replica 조회',
          strategy: 'DB/Cache',
        },
        {
          symptom: '인기 가맹점 1곳의 계좌에 초당 500건 입금이 몰려 행 락 대기 폭주',
          wrongReaction: '앱 서버를 20대로 늘린다',
          rightPrescription: '입금은 원장 INSERT만 먼저 쌓고, 가맹점 정산 잔액은 1초 단위 배치 집계(Hot Account 분산)',
          strategy: 'Async/Isolate',
        },
      ],
    },
    devopsPlaybook: {
      zeroInfraHeadline: '결제는 작은 팀이라도 "비밀키 보호·TLS 암호화·무유실 백업·정산 알람" 4가지는 1일 차부터 운영에 깔고 시작해야 합니다.',
      zeroInfraSteps: [
        {
          level: 'STEP A · 맨땅 0→1 (최소 안전선)',
          title: 'Managed HTTPS API + Multi-AZ Managed PostgreSQL + Secret Manager',
          stack: 'Cloud Run/ECS + AWS RDS(Multi-AZ + 자동 암호화) + Secret Manager + PG 웹훅 서명검증',
          why: 'DB 서버 1대가 물리 고장 나도 결제 원장이 1건도 안 날아가도록 Multi-AZ 복제와 자동 일일 백업(PITR)은 처음부터 켭니다.',
        },
        {
          level: 'STEP B · 실거래 운영 (보안·정산)',
          title: 'Private VPC 망 분리 + CI 자동 검증 + 일일 정산 대사 크론잡',
          stack: 'VPC Private Subnet(DB 외부접근 차단) + GitHub Actions + 정산 대사 배치 + Slack P1 경보',
          why: 'DB 포트를 인터넷에 열어두면 해킹 1순위입니다. DB는 사설망(Private Subnet)에 숨기고 매일 새벽 원장 0원 검증 배치를 자동 실행합니다.',
        },
        {
          level: 'STEP C · 금융권/대형 PG',
          title: 'Zero-Trust 감사 로그 + 멀티 PG 자동 페일오버 + 재해복구(DR)',
          stack: 'KMS 키 자동 로테이션 + WORM 감사 저장소 + Multi-Region DR 리허설',
          why: '특정 카드사/PG 장애 시 10초 안에 보조 PG로 자동 우회하고, 감사 로그는 관리자도 수정 불가능하게 보관합니다.',
        },
      ],
      cicdPipeline: [
        { stage: '1. Security & Lint', toolExample: 'Gitleaks + TypeCheck', whatItChecks: 'PG 시크릿키·카드정보 로그 노출 차단, strict 타입 검증', failureAction: '즉시 커밋/PR 차단' },
        { stage: '2. Financial Test', toolExample: 'Vitest (In-Memory ACID)', whatItChecks: '동시 출금 락 · 멱등키 3연타 · 복식부기 합=0 검증', failureAction: '배포 원천 봉쇄' },
        { stage: '3. DB Schema Check', toolExample: 'Migration Linter', whatItChecks: '테이블 장기 락을 유발하는 위험한 ALTER TABLE 차단', failureAction: '무중단 마이그레이션 수정 요구' },
        { stage: '4. Sandbox PG 검증', toolExample: 'Staging + Test PG', whatItChecks: '승인 → 부분취소 → 웹훅 재전송 E2E 확인', failureAction: '운영 승격 차단' },
        { stage: '5. Canary 배포', toolExample: '5% → 50% → 100%', whatItChecks: '결제 실패율 0% 확인 후 단계적 전환', failureAction: '오류 감지 시 10초 자동 롤백' },
      ],
      environmentStrategy:
        '운영 DB는 개발자 노트북에서 직접 접속 금지(읽기 전용 Bastion/승인 절차만 허용). 테스트 PG키와 운영 PG키는 물리적으로 다른 환경 변수 저장소에 분리합니다.',
      zeroDowntimeDbRule:
        '대형 원장 테이블에 CREATE INDEX를 그냥 걸면 테이블 전체 쓰기가 몇 분간 멈춥니다. PostgreSQL의 CREATE INDEX CONCURRENTLY처럼 락 없이 인덱스를 추가하는 무중단 DDL 규칙을 지킵니다.',
      monitoringMetrics: [
        { metric: '원장 불균형(SUM != 0) 건수', threshold: '단 1건이라도 즉시 P1 호출', whyItMatters: '1원이라도 어긋나면 회계·법적 사고로 직결됩니다.' },
        { metric: 'PG 승인 타임아웃 / 5xx 비율', threshold: '2% 초과 1분 지속', whyItMatters: '외부 PG 장애를 빠르게 감지해 서킷 브레이커/보조 PG로 전환해야 합니다.' },
        { metric: 'Outbox 미발행 적체(Lag)', threshold: '100건 초과 또는 1분 지연', whyItMatters: '결제 후 알림·포인트·정산 파이프라인이 막혔다는 조기 경보입니다.' },
      ],
      backupAndRollback:
        '동기식 Multi-AZ 복제(RPO=0, 데이터 유실 0) + 5분 단위 시점 복구(PITR) + 암호화된 원장 스냅샷을 법정 보관 기간(5년) 기준에 맞춰 별도 계정에 격리 보관합니다.',
      domainSpecialRule:
        '결제 DevOps 절대 원칙: 카드번호·CVC·비밀키는 로그에 절대 찍지 않기(PII 마스킹) + DB 계정에 ledger_entries UPDATE/DELETE 권한 박탈!',
    },
  },

  minigame: {
    erdTables: [
      {
        id: 'players',
        tableName: 'players',
        roleLabel: '플레이어 프로필 · 최고점',
        x: 34,
        y: 22,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'nickname', type: 'VARCHAR', key: 'UQ' },
          { name: 'best_score', type: 'INT', key: 'IDX' },
          { name: 'mmr_rating', type: 'INT' },
        ],
      },
      {
        id: 'game_sessions',
        tableName: 'game_sessions',
        roleLabel: '치트 검증용 세션 원장',
        x: 526,
        y: 22,
        columns: [
          { name: 'session_id', type: 'UUID', key: 'PK' },
          { name: 'player_id', type: 'BIGINT', key: 'FK' },
          { name: 'started_at', type: 'TIMESTAMP' },
          { name: 'verified_score', type: 'INT' },
        ],
      },
      {
        id: 'match_history',
        tableName: 'match_history',
        roleLabel: '1:1 대전 최종 결과 (종료 1회 저장)',
        x: 34,
        y: 174,
        columns: [
          { name: 'match_id', type: 'UUID', key: 'PK' },
          { name: 'winner_id', type: 'BIGINT', key: 'FK' },
          { name: 'loser_id', type: 'BIGINT', key: 'FK' },
          { name: 'duration_sec', type: 'INT' },
        ],
      },
      {
        id: 'redis_zset',
        tableName: 'Redis ZSET (메모리)',
        roleLabel: '실시간 TOP 100 전광판',
        x: 526,
        y: 174,
        columns: [
          { name: 'key', type: 'lb:weekly', key: 'PK' },
          { name: 'member', type: 'player_id' },
          { name: 'score', type: 'DOUBLE (정렬)' },
          { name: 'complexity', type: 'O(log N)' },
        ],
      },
    ],
    erdRelations: [
      { id: 'g1', fromTableId: 'players', toTableId: 'game_sessions', cardinality: '1:N', label: '유저 1 : 플레이 세션 N' },
      { id: 'g2', fromTableId: 'players', toTableId: 'match_history', cardinality: '1:N', label: '종료 후 결과만 영구 저장' },
      { id: 'g3', fromTableId: 'game_sessions', toTableId: 'redis_zset', cardinality: 'ASYNC', label: '검수 통과 점수만 ZADD' },
    ],
    sqlExamples: [
      {
        id: 'game-ddl',
        kind: 'DDL',
        title: '1. 치트 검증용 세션 & 랭킹 내림차순 인덱스 DDL',
        purpose: '게임 시작 시각을 서버에 기록하고, 종료 시 최고점만 빠르게 갱신할 구조를 만듭니다.',
        sql: `CREATE TABLE players (
  id         BIGINT PRIMARY KEY,
  nickname   VARCHAR(40) NOT NULL UNIQUE,
  best_score INT NOT NULL DEFAULT 0,
  mmr_rating INT NOT NULL DEFAULT 1000
);

-- 랭킹 조회 풀스캔 방지 내림차순 인덱스
CREATE INDEX idx_players_best_score
  ON players (best_score DESC);

CREATE TABLE game_sessions (
  session_id     UUID PRIMARY KEY,
  player_id      BIGINT NOT NULL REFERENCES players(id),
  started_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at       TIMESTAMP,
  verified_score INT,
  status         VARCHAR(16) NOT NULL DEFAULT 'PLAYING'
);`,
        kidExplanation:
          '오락실에 동전을 넣는 순간(started_at) 직원이 스톱워치를 눌러놓고, 끝나면 기록지에 최고 점수(best_score)만 적어 1등부터 줄 세우기 좋게 목차(DESC 인덱스)를 붙여두는 것입니다.',
        antiPatternWarning:
          '게임 중 캐릭터가 코인 1개 먹을 때마다 UPDATE players SET score = score + 1을 날리면 유저 50명만 모여도 DB가 뻗습니다.',
      },
      {
        id: 'game-verify-upsert',
        kind: 'TX',
        title: '2. 서버 권위 치트 검증 + 최고 점수 갱신 SQL (종료 시 1회 실행)',
        purpose: '이미 끝난 세션 재사용(리플레이 공격)을 막고, 최고점일 때만 players를 갱신합니다.',
        sql: `BEGIN;

-- 1) PLAYING 상태인 본인 세션만 딱 1번 종료 (중복 점수 제출 차단!)
UPDATE game_sessions
SET ended_at = CURRENT_TIMESTAMP,
    verified_score = :server_checked_score,
    status = 'VERIFIED'
WHERE session_id = :session_id
  AND player_id  = :player_id
  AND status     = 'PLAYING';

-- 2) 기존 최고점보다 높을 때만 갱신 (GREATEST)
UPDATE players
SET best_score = GREATEST(best_score, :server_checked_score)
WHERE id = :player_id;

COMMIT;`,
        kidExplanation:
          '같은 게임 영수증으로 점수를 10번 중복 제출하는 치트를 WHERE status = PLAYING 한 줄로 막고, 신기록일 때만(GREATEST) 트로피 기록을 덮어씁니다.',
        antiPatternWarning:
          'session_id 상태 검증 없이 점수 제출 API를 열어두면 해커가 1판 깨고 똑같은 요청을 100번 복사해 랭킹·보상을 무한 복사합니다.',
      },
      {
        id: 'game-redis-zset',
        kind: 'QUERY',
        title: '3. 초고속 실시간 TOP 100 & 내 순위 조회 (Redis ZSET 명령)',
        purpose: '100만 명 랭킹에서도 1ms 안에 1~100등과 내 등수를 동시에 꺼냅니다.',
        sql: `-- 1) 검수 통과 점수 등록 (기존보다 높을 때만 GT 옵션으로 갱신)
ZADD leaderboard:weekly GT 48500 "player:42"

-- 2) 실시간 TOP 100 전광판 조회 (높은 점수 순)
ZREVRANGE leaderboard:weekly 0 99 WITHSCORES

-- 3) "내 순위는 몇 등?" 0.001초 즉시 조회 (0-based -> +1등)
ZREVRANK leaderboard:weekly "player:42"`,
        kidExplanation:
          'DB에서 10만 명 점수를 매번 처음부터 줄 세우면 2초 걸리지만, Redis ZSET은 점수가 들어오자마자 자기 자리를 찾아가는 마법의 전광판이라 0.001초 만에 등수가 나옵니다.',
        antiPatternWarning:
          'Redis 메모리만 믿고 DB(players)에 백업을 안 해두면 서버 재부팅 한 번에 전체 유저 랭킹이 0으로 초기화됩니다.',
      },
    ],
    techStack: [
      {
        category: '게임 서버 런타임',
        recommended: 'Node.js(TypeScript + uWebSockets/Socket.io) 또는 Go',
        alternatives: '대형 3D/FPS는 C++ / Rust / C#',
        selectionCriteria:
          '웹 미니게임·실시간 대전은 수천 개의 WebSocket 동시 연결을 적은 메모리로 유지하고 JSON/바이너리 패킷을 빠르게 중계하는 이벤트 루프 런타임이 유리합니다.',
        avoidMistake: '실시간 대전 게임에 매 0.1초마다 HTTP 폴링(setInterval fetch)을 쓰면 서버 네트워크 비용과 핑 지연이 폭발합니다.',
      },
      {
        category: '실시간 상태 · 랭킹 엔진',
        recommended: '서버 인메모리(방 상태) + Redis (ZSET 랭킹 + Pub/Sub)',
        alternatives: '동시 300명 이하 미니게임은 단일 서버 메모리만으로 시작',
        selectionCriteria:
          '초당 30회 바뀌는 좌표·체력은 RAM(메모리)에 두고, 전체 랭킹과 멀티 서버 간 방 방송만 Redis에 맡깁니다.',
        avoidMistake: '초당 30회 프레임 상태를 PostgreSQL/MySQL에 저장하려 하면 디스크 I/O 병목으로 바로 렉이 걸립니다.',
      },
      {
        category: '영구 전적 DB',
        recommended: 'PostgreSQL 또는 SQLite(소규모)',
        alternatives: '매치 리플레이 대용량 JSON은 S3 오브젝트 스토리지',
        selectionCriteria:
          '유저 계정, 시즌 최고점, 승패 전적, 아이템 보유량 등 "절대 날아가면 안 되는 최종 결과"만 RDBMS에 저장합니다.',
        avoidMistake: '무거운 리플레이 로그(MB 단위)를 RDBMS 테이블에 쌓지 말고 S3/R2 같은 파일 스토리지에 넣고 DB엔 URL만 저장하세요.',
      },
    ],
    scalingPlaybook: {
      scaleUpSummary:
        '방(Room) 하나에 유저가 몰리거나 AI 계산이 많을 땐 먼저 CPU 코어가 많은 서버로 Scale-Up하고 Worker Thread를 늘립니다.',
      scaleOutSummary:
        '게임 서버를 여러 대로 늘릴 땐 일반 웹과 달리 "같은 방 유저는 반드시 같은 서버에 붙이는(Sticky Room Routing)" 방식 + Redis Pub/Sub을 씁니다.',
      domainScaleStrategy:
        '게임의 생명은 핑(Latency)입니다. DB보다 먼저 "메모리 처리 → Worker Thread CPU 분리 → Redis ZSET → 유저와 가까운 리전(서울/도쿄) 배치" 순으로 확장합니다.',
      dbScalingOrder: [
        '1단계: 게임 진행 중 DB 쓰기 0회로 만들기 (종료 시 1회만 INSERT/UPDATE)',
        '2단계: 랭킹 조회를 DB ORDER BY에서 Redis ZSET으로 이관',
        '3단계: AI/물리 연산을 메인 Event Loop에서 Worker Thread로 분리',
        '4단계: 멀티 게임 서버 증설 + 방 단위 Sticky 라우팅 + Redis Pub/Sub',
        '5단계: 글로벌 유저 확장 시 리전별(아시아/북미/유럽) 게임 서버 분산 배치',
      ],
      bottleneckRecipes: [
        {
          symptom: '유저 200명일 뿐인데 모든 방 캐릭터 움직임이 0.5초씩 뚝뚝 끊김',
          wrongReaction: 'DB를 비싼 걸로 Scale-Up한다',
          rightPrescription: 'Node.js Event Loop 지연 측정 → AI 계산/압축 로직을 Worker Thread로 즉시 분리',
          strategy: 'Async/Isolate',
        },
        {
          symptom: '게임 서버를 2대로 늘렸더니 친구와 같은 방에 들어갔는데 서로 안 보임',
          wrongReaction: 'WebSocket을 포기하고 HTTP로 바꾼다',
          rightPrescription: '방 ID 기반 Sticky 라우팅(같은 방=같은 서버) 적용 또는 Redis Pub/Sub으로 서버 간 브로드캐스트 연결',
          strategy: 'Scale-Out',
        },
        {
          symptom: '시즌 마감 1시간 전 랭킹 조회 버튼 폭주로 DB CPU 100%',
          wrongReaction: '랭킹 페이지를 닫아버린다',
          rightPrescription: 'Redis ZSET(ZREVRANGE)으로 전환하고, 프론트엔드는 10초 캐시/CDN 적용',
          strategy: 'DB/Cache',
        },
      ],
    },
    devopsPlaybook: {
      zeroInfraHeadline: '간단한 웹 게임이라도 "WebSocket 유지 + 경기 중 안 끊기는 배포(Graceful Shutdown)"가 일반 웹과 결정적으로 다릅니다!',
      zeroInfraSteps: [
        {
          level: 'STEP A · 맨땅 0→1 (1인 인디 게임)',
          title: 'WebSocket 지원 PaaS + Managed DB + Cloudflare',
          stack: 'Fly.io / Railway (상시 프로세스·WS 지원!) + Upstash Redis + Supabase/SQLite',
          why: '중요! Vercel 같은 Serverless 함수는 10초 만에 끊겨 WebSocket 대전을 못 돌립니다. 상시 켜져 있는 컨테이너 PaaS(Fly.io/Railway)를 골라야 합니다.',
        },
        {
          level: 'STEP B · 동시 1,000명+ (시즌제 운영)',
          title: 'Docker + CI 치트 테스트 + Graceful Shutdown 배포',
          stack: 'Docker + GitHub Actions + AWS ECS/ALB(Sticky Session) + Managed Redis',
          why: '새 버전을 배포할 때 진행 중인 게임방이 강제 종료되면 유저가 바로 이탈합니다. 신규 방만 새 서버로 보내고 기존 방이 끝난 뒤 구 서버를 끄는 Draining을 적용합니다.',
        },
        {
          level: 'STEP C · 글로벌 멀티 리전',
          title: '리전별 엣지 게임 서버 + 핑 기반 매칭 + DDoS 방어',
          stack: 'Fly.io Multi-Region / Agones(K8s) + Cloudflare Spectrum + Grafana 실시간 핑 대시보드',
          why: '게임 사이트는 경쟁자/악성 유저의 DDoS 공격이 잦아 앞단 DDoS 보호와 초당 패킷 Rate Limit가 필수입니다.',
        },
      ],
      cicdPipeline: [
        { stage: '1. Lint & Protocol', toolExample: 'TS strict + Shared Types', whatItChecks: '클라이언트↔서버 WebSocket 패킷 타입 불일치 사전 차단', failureAction: 'PR 차단' },
        { stage: '2. Anti-Cheat Test', toolExample: 'Vitest', whatItChecks: '비정상 점수(999999), 세션 재사용, 초당 100회 매크로 차단 테스트', failureAction: '빌드 중단' },
        { stage: '3. Load Sim', toolExample: 'WS Bot Script', whatItChecks: '가상 봇 100명 동시 입장 시 Event Loop 핑 < 30ms 유지 확인', failureAction: '성능 회귀 경고' },
        { stage: '4. Drain Deploy', toolExample: 'Graceful Shutdown', whatItChecks: '신규 매칭 차단 → 진행 중 경기 종료 대기 → 무중단 교체', failureAction: '이전 이미지 복원' },
      ],
      environmentStrategy:
        '개발 환경에서는 치트 검증 완화/디버그 치트키를 환경 변수로 허용할 수 있지만, Production 빌드에서는 디버그 엔드포인트 자체를 컴파일·라우팅에서 완전히 제거합니다.',
      zeroDowntimeDbRule:
        '게임 서버는 배포 시 클라이언트 WebSocket 재연결 폭주(Reconnect Storm)가 발생합니다. 프론트엔드에 랜덤 지터(Jitter: 0.5~3초 랜덤 대기 후 재접속)를 반드시 넣어 서버가 재시작 직후 다시 쓰러지는 걸 막습니다.',
      monitoringMetrics: [
        { metric: 'Event Loop Lag & WebSocket RTT(핑)', threshold: 'Lag > 50ms 또는 핑 > 120ms', whyItMatters: '게임에서 0.1초 렉은 곧 "망겜" 평가로 직결됩니다.' },
        { metric: '치트 검증 거절(REJECTED) 급증', threshold: '평시 대비 5배 급증', whyItMatters: '새로운 매크로·핵 스크립트가 퍼졌다는 즉각 신호입니다.' },
        { metric: '동시 접속 소켓 수 & 서버 메모리', threshold: '메모리 80% 초과', whyItMatters: '방 종료 후 인메모리 객체 정리(GC)가 누락되는 메모리 누수를 조기 포착합니다.' },
      ],
      backupAndRollback:
        'Redis ZSET이 날아가도 `SELECT id, best_score FROM players`로 10초 만에 랭킹을 100% 재구축하는 복구 스크립트(`rebuild-leaderboard`)를 항상 준비해 둡니다.',
      domainSpecialRule:
        '게임 DevOps 핵심: Serverless(Vercel Functions)는 WebSocket 상시 대전 불가 → 컨테이너 PaaS 선택 + 경기 중 방을 안 끊는 Graceful Draining + 재접속 랜덤 지터!',
    },
  },

  'toss-scale': {
    erdTables: [
      {
        id: 'transfer_ledger',
        tableName: '[코어 DB] transfer_ledger',
        roleLabel: '송금 핵심 원장 (물리 격리)',
        x: 34,
        y: 22,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'from_acct', type: 'BIGINT', key: 'IDX' },
          { name: 'to_acct', type: 'BIGINT', key: 'IDX' },
          { name: 'amount_krw', type: 'BIGINT' },
        ],
      },
      {
        id: 'outbox_events',
        tableName: '[코어 DB] outbox_events',
        roleLabel: '원장과 동일 Tx 커밋 (유실 0)',
        x: 526,
        y: 22,
        columns: [
          { name: 'event_id', type: 'UUID', key: 'PK' },
          { name: 'topic', type: 'transfer.done' },
          { name: 'payload_json', type: 'JSONB' },
          { name: 'published_at', type: 'TIMESTAMP', key: 'IDX' },
        ],
      },
      {
        id: 'processed_events',
        tableName: '[이벤트 DB] processed_events',
        roleLabel: 'Kafka 중복 수신 멱등 방어',
        x: 34,
        y: 174,
        columns: [
          { name: 'event_id', type: 'UUID', key: 'PK' },
          { name: 'consumer', type: 'point-svc' },
          { name: 'processed_at', type: 'TIMESTAMP' },
          { name: 'status', type: 'DONE' },
        ],
      },
      {
        id: 'point_rewards',
        tableName: '[이벤트 DB] point_rewards',
        roleLabel: '격리 DB (죽어도 송금 생존)',
        x: 526,
        y: 174,
        columns: [
          { name: 'id', type: 'BIGINT', key: 'PK' },
          { name: 'user_id', type: 'BIGINT', key: 'IDX' },
          { name: 'points', type: 'INT' },
          { name: 'source_event', type: 'UUID', key: 'UQ' },
        ],
      },
    ],
    erdRelations: [
      { id: 't1', fromTableId: 'transfer_ledger', toTableId: 'outbox_events', cardinality: '1:1', label: '같은 ACID 트랜잭션' },
      { id: 't2', fromTableId: 'outbox_events', toTableId: 'processed_events', cardinality: 'ASYNC', label: 'Kafka 최소 1회 전달' },
      { id: 't3', fromTableId: 'processed_events', toTableId: 'point_rewards', cardinality: '1:1', label: '중복 0% 포인트 적립' },
    ],
    sqlExamples: [
      {
        id: 'toss-outbox-tx',
        kind: 'TX',
        title: '1. 이중 쓰기(Dual Write) 해결: 원장 + Outbox 단일 트랜잭션 SQL',
        purpose: 'DB 저장 후 Kafka 전송 직전 서버가 죽어 이벤트가 증발하는 대형 분산 장애를 막습니다.',
        sql: `BEGIN;

-- 1) 송금 코어 원장 기록
INSERT INTO transfer_ledger (id, from_acct, to_acct, amount_krw)
VALUES (:tx_id, :from_acct, :to_acct, :amount_krw);

-- 2) 같은 DB 트랜잭션 안에 Outbox 이벤트 기록 (절대 유실 불가!)
INSERT INTO outbox_events (event_id, topic, payload_json, published_at)
VALUES (:event_uuid, 'transfer.completed', :json_payload, NULL);

COMMIT;
-- 이제 Kafka 발행은 별도 릴레이 워커가 비동기로 안전하게 처리합니다!`,
        kidExplanation:
          '편지를 쓰자마자 우체국(Kafka)에 뛰어가는 대신, 금고 안에 "송금 기록 + 우체국에 보낼 편지"를 동시에 넣어둡니다. 정전이 나도 전기가 돌아오면 우체부가 미발송 편지를 꺼내 반드시 보냅니다.',
        antiPatternWarning:
          'DB COMMIT 후 앱 코드에서 바로 kafka.send()를 호출하면 네트워크 순간 단절 시 송금은 됐는데 포인트·알림은 영원히 사라집니다.',
      },
      {
        id: 'toss-skip-locked',
        kind: 'OPS',
        title: '2. 릴레이 워커 10대가 안 싸우고 꺼내는 SKIP LOCKED SQL',
        purpose: 'Outbox 워커를 여러 대로 Scale-Out해도 같은 이벤트를 중복 꺼내지 않게 합니다.',
        sql: `-- 워커 10대가 동시에 실행해도 남이 잡은 행은 건너뛰고(SKIP LOCKED) 새 행만 집음!
SELECT event_id, topic, payload_json
FROM outbox_events
WHERE published_at IS NULL
ORDER BY event_id ASC
LIMIT 100
FOR UPDATE SKIP LOCKED;`,
        kidExplanation:
          '컨베이어 벨트에 택배 1,000개가 쌓였을 때 직원 10명이 서로 같은 상자를 잡으려고 싸우지 않고, 이미 남이 집은 상자는 건너뛰고(SKIP LOCKED) 다음 상자부터 100개씩 나눠 나르는 기술입니다.',
        antiPatternWarning:
          'SKIP LOCKED 없이 여러 워커가 같은 미발행 테이블을 읽으면 락 경합으로 DB가 멈추거나 같은 알림이 10번 발송됩니다.',
      },
      {
        id: 'toss-idempotent-consumer',
        kind: 'TX',
        title: '3. Kafka 중복 전달을 0%로 막는 멱등 컨슈머(Idempotent Consumer) SQL',
        purpose: '분산 메시지 버스는 같은 이벤트를 2번 줄 수 있으므로, 소비자 DB에서 PK로 중복을 튕겨냅니다.',
        sql: `BEGIN;

-- 이미 처리한 event_id면 충돌 시 아무것도 안 함 (affected_rows = 0)
INSERT INTO processed_events (event_id, consumer)
VALUES (:event_uuid, 'point-reward-service')
ON CONFLICT (event_id) DO NOTHING;

-- 앱 코드: affected_rows === 0 이면 "이미 적립한 중복 이벤트!" -> 즉시 COMMIT & 종료
-- affected_rows === 1 일 때만 실제 포인트 적립 실행!
INSERT INTO point_rewards (id, user_id, points, source_event)
VALUES (:reward_id, :user_id, 100, :event_uuid);

COMMIT;`,
        kidExplanation:
          '우체부가 같은 당첨 편지를 실수로 두 번 배달해도, 현관문 장부(processed_events)에 이미 적힌 편지 번호면 "이미 받았어요!" 하고 포인트를 두 번 주지 않는 방어막입니다.',
        antiPatternWarning:
          'Kafka는 "정확히 1번"보다 "최소 1회(At-Least-Once)" 전달이 현실입니다. 소비자 멱등성을 안 짜면 이벤트 재처리 때 포인트가 2배로 복사됩니다.',
      },
    ],
    techStack: [
      {
        category: '도메인별 서비스 스택 (Polyglot)',
        recommended: '코어 송금: Kotlin/Spring Boot · BFF/게이트웨이: TypeScript/Node · 고부하: Go',
        alternatives: '초기엔 팀 전체가 1개 언어(모듈러 모놀리스)로 통일',
        selectionCriteria:
          '대형 핀테크는 하나의 만능 스택이 아니라, 금융 원장은 강한 타입·트랜잭션 생태계, 대량 동시 접속 입구는 논블로킹/저메모리 스택을 도메인 성격에 맞춰 조합합니다.',
        avoidMistake: '10명도 안 되는 팀에서 "토스처럼 MSA + 언어 4개"를 흉내 내면 배포·장애 대응하다 서비스가 망합니다.',
      },
      {
        category: '메시징 · 스파이크 버퍼',
        recommended: 'Apache Kafka (대용량 이벤트 스트림) + Redis Cluster (Singleflight/Rate Limit)',
        alternatives: '중규모는 AWS SQS/SNS로 운영 부담 대폭 절감',
        selectionCriteria:
          '1,000만 푸시 폭주를 흡수(Peak Shaving)하고 여러 도메인(포인트·알림·FDS·데이터레이크)이 같은 송금 이벤트를 각자 구독해야 할 때 Kafka를 도입합니다.',
        avoidMistake: '구독자가 1곳뿐인 단순 작업에 Kafka 브로커 3대+주키퍼/KRaft를 직접 운영하면 인프라 관리 비용이 배보다 배꼽이 커집니다.',
      },
      {
        category: '데이터 저장소 분리 (CQRS · Bulkhead)',
        recommended: '코어 DB(Primary+Replica) + 이벤트 격리 DB + ClickHouse/BigQuery(분석)',
        alternatives: '초기엔 스키마(Schema) 논리 분리 → 트래픽 폭주 시 물리 DB 분리',
        selectionCriteria:
          '핵심(송금)과 비핵심(행운퀴즈/마케팅)의 장애 운명을 물리적으로 끊기 위해 DB 인스턴스와 커넥션 풀을 따로 둡니다.',
        avoidMistake: '서비스 코드만 MSA로 쪼개놓고 DB 1대를 같이 쓰면(Shared DB Anti-Pattern) 이벤트 장애 시 송금도 똑같이 죽습니다.',
      },
    ],
    scalingPlaybook: {
      scaleUpSummary:
        '핵심 송금 원장 Primary DB는 장애 위험을 줄이기 위해 고사양 하드웨어 Scale-Up + Multi-AZ로 최대치까지 버틴 뒤 샤딩을 검토합니다.',
      scaleOutSummary:
        'API Gateway, BFF, 이벤트 서버, Kafka 컨슈머는 트래픽 스파이크에 맞춰 수십~수백 대 파드(Pod)로 수평 Scale-Out 합니다.',
      domainScaleStrategy:
        '대형 핀테크 확장의 본질은 "더 크게 키우기"보다 "망가져도 되는 것과 절대 망가지면 안 되는 것을 벽(Bulkhead)으로 갈라놓기"입니다.',
      dbScalingOrder: [
        '1단계: 핵심(송금) vs 비핵심(이벤트/마케팅) DB 및 커넥션 풀 물리 격리 (Bulkhead)',
        '2단계: 홈 화면 조회(초당 10만)를 Redis Singleflight + Read Replica로 완전 이관',
        '3단계: 푸시 스파이크를 Rate Limit + Kafka 토픽 파티션으로 버퍼링(Peak Shaving)',
        '4단계: Outbox + 멱등 컨슈머로 서비스 간 비동기 최종 일관성(Saga) 정착',
        '5단계: 원장 계좌 샤딩 + 멀티 리전 액티브-액티브 무중단 아키텍처',
      ],
      bottleneckRecipes: [
        {
          symptom: '행운퀴즈 푸시 직후 퀴즈 서버가 느려지더니 송금 화면까지 흰 화면',
          wrongReaction: '전체 서버 스펙을 2배로 올린다',
          rightPrescription: '송금/퀴즈 커넥션 풀·DB 물리 격리 + 퀴즈 호출에 서킷 브레이커(0.3초 초과 시 "잠시 점검중" 즉시 반환)',
          strategy: 'Async/Isolate',
        },
        {
          symptom: '캐시 TTL 만료 순간마다 5분 주기로 DB CPU가 100% 스파이크',
          wrongReaction: 'DB를 계속 Scale-Up한다',
          rightPrescription: 'Singleflight(대표 1명만 DB 조회) + TTL에 랜덤 지터(300초 ± 30초) 추가해 동시 만료 방지',
          strategy: 'DB/Cache',
        },
        {
          symptom: 'Kafka 이벤트가 폭주해 포인트 적립이 10분 밀림',
          wrongReaction: '송금 요청을 동기 호출로 되돌린다 (송금까지 느려짐!)',
          rightPrescription: 'Kafka 파티션 수에 맞춰 포인트 컨슈머 인스턴스만 Scale-Out (송금 코어는 0% 영향)',
          strategy: 'Scale-Out',
        },
      ],
    },
    devopsPlaybook: {
      zeroInfraHeadline: '토스급 무중단 운영의 비밀은 "사람의 실수를 가정하고, 1%만 먼저 배포(Canary)하며, 망가지면 10초 만에 자동 차단(Feature Flag · Rollback)"하는 시스템입니다.',
      zeroInfraSteps: [
        {
          level: 'STEP A · 초기 모듈러 모놀리스',
          title: '도메인 폴더 분리 + 통합 CI + 중앙 로그/트레이스 ID',
          stack: 'Docker + GitHub Actions + Managed DB/Redis + Request-ID 구조화 로깅(JSON)',
          why: '처음부터 K8s+MSA를 깔지 말고, 코드 경계와 Request-ID 로깅부터 갖춰 두어야 나중에 트래픽이 터질 때 이벤트 도메인만 칼같이 떼어낼 수 있습니다.',
        },
        {
          level: 'STEP B · 도메인 분리 & 무중단',
          title: 'Kubernetes/ECS 오토스케일 + Canary 배포 + Feature Flag 킬스위치',
          stack: 'Terraform(IaC) + ECS/EKS + Argo Rollouts(Canary) + OpenTelemetry 분산 추적',
          why: '새 코드를 전체 유저에게 한 번에 깔지 않고 1% → 10% → 100%로 올리며 에러율을 자동 감시합니다. 이벤트 기능에 장애가 나면 재배포 없이 Feature Flag 1클릭으로 즉시 끕니다.',
        },
        {
          level: 'STEP C · 초대형 무중단 (토스급)',
          title: '카오스 엔지니어링 + 푸시 트래픽 스로틀링 + Multi-AZ 자동 페일오버',
          stack: 'Chaos Testing(의도적 장애 주입) + Prometheus/Grafana SLO + PagerDuty 온콜 자동화',
          why: '실제 장애가 새벽 3시에 터지기 전에, 낮에 일부러 이벤트 DB를 꺼보고 "정말 송금이 100% 살아남는가?"를 정기적으로 훈련합니다.',
        },
      ],
      cicdPipeline: [
        { stage: '1. Static & Contract', toolExample: 'OpenAPI / Schema Check', whatItChecks: '서비스 간 API·Kafka 이벤트 스키마 하위 호환성 검증', failureAction: '호환성 깨지는 변경 차단' },
        { stage: '2. Isolated Tests', toolExample: 'Unit + Testcontainers', whatItChecks: 'Outbox · 멱등 소비 · 서킷 브레이커 동작 자동 검증', failureAction: 'PR 머지 차단' },
        { stage: '3. Canary 1% 배포', toolExample: 'Argo Rollouts / ALB', whatItChecks: '실트래픽 1%만 신버전 유입 → P95·5xx 자동 비교', failureAction: '기준 이탈 시 즉시 자동 롤백' },
        { stage: '4. Progressive 10→100%', toolExample: 'Automated Gate', whatItChecks: '에러율 0.1% 미만 유지 시 단계적 확장', failureAction: 'Feature Flag 즉시 OFF' },
        { stage: '5. Distributed Trace', toolExample: 'OpenTelemetry + TraceID', whatItChecks: 'Gateway→송금→Kafka→포인트 전 구간 지연 시각화', failureAction: '병목 구간 자동 경보' },
      ],
      environmentStrategy:
        '모든 인프라는 콘솔 클릭이 아니라 코드(Terraform IaC)로 관리해 Staging과 Production이 100% 동일한 네트워크·보안 정책을 갖게 합니다.',
      zeroDowntimeDbRule:
        'Expand & Contract + 하위 호환 Kafka 스키마(새 필드 추가는 Optional로만, 기존 필드 삭제/타입 변경 금지)로 구버전·신버전 서버가 동시에 떠 있는 배포 순간에도 0% 에러를 보장합니다.',
      monitoringMetrics: [
        { metric: '핵심 송금 SLO 가용성 & P99 지연', threshold: '가용성 99.99% 미만 / P99 > 300ms', whyItMatters: '비핵심 이벤트와 별도로 핵심 금융 SLO를 최상위 전광판에 격리 모니터링합니다.' },
        { metric: 'Circuit Breaker OPEN 상태 전환', threshold: '발생 즉시 경보', whyItMatters: '하위 도메인 장애를 차단해 송금을 보호하고 있다는 뜻이자 즉시 원인 조사가 필요한 신호입니다.' },
        { metric: 'Kafka Consumer Lag & Outbox 적체', threshold: 'Lag 10,000건 초과 또는 증가 추세', whyItMatters: '푸시 스파이크 후 비동기 워커가 밀리고 있으니 컨슈머 Scale-Out이 필요하다는 신호입니다.' },
      ],
      backupAndRollback:
        '코드 롤백(Canary 10초 원복) + 기능 롤백(Feature Flag 1초 OFF) + 데이터 롤백(Multi-AZ PITR + Kafka Offset 재처리) 3중 복구 체계를 갖춥니다.',
      domainSpecialRule:
        '토스급 DevOps 황금률: "푸시 알림도 인프라 부하의 일부다!" — 1,000만 푸시를 1초에 쏘지 않고 5~10분 분할 발송(Throttling) + 비핵심 기능 1클릭 킬스위치(Feature Flag) 필수!',
    },
  },
};
