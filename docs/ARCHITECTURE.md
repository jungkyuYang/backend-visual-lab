# Backend Visual Lab — 아키텍처 설계 및 분리 이유 (ADR)

이 문서는 **왜 `backend-visual-lab`을 지금의 3-워크스페이스 의존성 구조로 설계했는지**와 **실무 백엔드가 어떤 계층·운영·CI/CD 경계로 운영되는지**를 정리한 아키텍처 기준서입니다.

---

## 1. 전체 End-to-End 요청 흐름 (Big Picture)

실제 프로덕션 백엔드에서 사용자가 결제 버튼 1번을 누르면, Stage 0~7에서 배운 8개 개념은 아래와 같은 단일 파이프라인으로 이어집니다.

```mermaid
flowchart LR
  C["1. Browser (Stage 0)"] --> RL["2. Rate Limiter 429 (Stage 6)"]
  RL --> CORS["3. CORS & Event Loop (Stage 1)"]
  CORS --> AUTH["4. JWT Auth 401 (Stage 2)"]
  AUTH --> LAYER["5. Middleware -> Controller -> Service (Stage 7)"]
  LAYER --> IDEM["6. Idempotency-Key (Stage 5)"]
  IDEM --> CACHE["7. Cache / Singleflight (Stage 6)"]
  CACHE --> TX["8. Transaction & Lock (Stage 4)"]
  TX --> DB["9. B-Tree Index & SQLite DB (Stage 0, 3)"]
  DB --> PUB["10. Pub/Sub & 201 Response (Stage 6)"]
```

### 왜 이 순서여야 하는가?
1. **싼 방어가 비싼 연산보다 앞에 온다**: Rate Limiter(0.1ms) → CORS → JWT 서명 검증 → 비즈니스 로직 → DB 트랜잭션 순으로 배치해야 악의적·중복 트래픽이 DB까지 내려가지 않습니다.
2. **멱등성은 트랜잭션 직전에 온다**: 같은 `Idempotency-Key`로 재시도가 들어오면 DB 쓰기를 실행하지 않고 저장된 결과를 즉시 돌려줍니다.
3. **외부 알림(Pub/Sub)은 DB 커밋 이후에 온다**: DB 트랜잭션이 롤백될 수도 있는데 알림을 먼저 보내면 유령 알림이 발생합니다.

---

## 2. 3-워크스페이스 단방향 의존성 DAG (Dependency Separation)

```mermaid
flowchart TB
  SHARED["@backend-visual-lab/shared<br/>(순수 계약 DTO · API 에러 · UI 품질 규칙 · 런타임 의존성 0)"]
  SERVER["@backend-visual-lab/server<br/>(Hono · Node 22 SQLite · 중앙 에러/보안 미들웨어)"]
  WEB["@backend-visual-lab/web<br/>(React 19 · Vite · 15종 데이터 연동 SVG)"]
  QA["scripts/qa-ui-playwright.mjs<br/>(Headless Chromium 29-View CI Gate)"]

  SERVER --> SHARED
  WEB --> SHARED
  QA --> SHARED
```

```text
backend-visual-lab/
├── shared/   # @backend-visual-lab/shared (Single Source of Truth)
│   └── src/
│       ├── api.ts                        # ApiErrorResponse, HealthResponse 계약
│       ├── blueprint.ts                  # 6대 도메인/노드/ERD/SQL/패턴/DevOps DTO 계약
│       └── ui-quality-rules.ts           # 순수 함수 기반 UI/UX 구조 결함 판정 규칙
├── server/   # @backend-visual-lab/server (Node 22 + Hono + SQLite)
│   └── src/
│       ├── config/env.ts                 # 환경변수 파싱·유효성 검증 (PORT, DB_PATH 등)
│       ├── http/errors.ts                # 도메인 예외 클래스 AppError
│       ├── http/middleware.ts            # X-Request-Id, 보안 헤더, 요청 로깅
│       ├── http/static-assets.ts         # 프로덕션 정적 에셋 서빙 (Path Traversal 차단)
│       ├── db/sqlite.ts                  # DB 초기화 및 SQL 실행 계측
│       ├── app.ts                        # Composition Root (DI 조립 · 중앙 404/500)
│       ├── index.ts                      # HTTP 바인딩 + SIGINT/SIGTERM Graceful Shutdown
│       └── stages/
│           ├── blueprints/               # 실전 6대 도메인 요구사항 -> 아키텍처 규칙 엔진
│           ├── stage0~6-*.ts             # 각 메커니즘별 집중 실습 모듈
│           └── stage7-architecture/      # 4계층 분리 + DI 정석 레퍼런스
├── web/      # @backend-visual-lab/web (React 19 + Vite 시각화 클라이언트)
│   └── src/
│       ├── components/visuals/           # 15종 데이터 연동 SVG 시각화 모델
│       └── stages/blueprints/            # Step 1~6 모듈화 패널 (Step3/4/5/6 분리)
├── scripts/
│   └── qa-ui-playwright.mjs              # 프로덕션 서버 실기동 + 29개 화면 Headless E2E Gate
├── Dockerfile & docker-compose.yml       # 멀티스테이지 Node 22 non-root 운영 컨테이너
└── .github/workflows/ci.yml              # 5-Gate CI (lint · typecheck · build · test · qa:ui)
```

---

## 3. 핵심 아키텍처 의사결정 기록 (ADR)

### ADR-001: 왜 `@backend-visual-lab/shared`로 계약과 QA 규칙을 분리했는가?
- **단일 진실 원천(Single Source of Truth)**: 서버와 프론트엔드가 Blueprint DTO를 각자 복제해 두면 필드 추가·변경 시 조용히 불일치가 발생합니다.
- **테스트와 CI의 동일 규칙 보장**: `ui-quality-rules.ts`를 `shared`에 두어 Vitest 단위 테스트와 Playwright CI 실브라우저 게이트가 **완전히 동일한 판정 함수**를 import합니다.

### ADR-002: 왜 `createApp(db, options)`로 DB와 설정을 외부 주입(DI)했는가?
- **운영/테스트/CI 완전 격리**: [index.ts](../server/src/index.ts)는 환경변수 기반 파일 DB(`DB_PATH`), Vitest는 `:memory:` SQLite, Playwright E2E 게이트는 임시 DB + 임시 포트를 각각 주입합니다.
- **단일 포트 프로덕션 서빙**: `STATIC_WEB_DIR`에 빌드된 `web/dist`가 존재하면 서버가 `/assets/*`와 SPA fallback을 함께 서빙하되, `/api/*` 미존재 경로는 항상 구조화된 JSON `404 NOT_FOUND`를 반환합니다.

### ADR-003: 왜 로컬 0마찰(`node:sqlite`)과 프로덕션 `Dockerfile`을 모두 제공하는가?
- **학습 진입 장벽 최소화**: 처음 실행할 때는 Docker 없이 `npm install && npm run dev`로 10초 만에 실제 서버·DB를 체험합니다.
- **실전 배포 기준 증명**: 동시에 멀티스테이지 `Dockerfile`(non-root `node` 사용자, `/api/health` HEALTHCHECK, `SIGTERM` Graceful Shutdown)과 `docker-compose.yml`을 제공해 Step 6 DevOps 기준을 레포 스스로 증명합니다.

### ADR-004: 언제 4계층으로 나누고, 언제 나누지 않는가?
- **Stage 0~5**: 학습자가 한 파일에서 요청→SQL 흐름을 직관적으로 따라가야 하므로 의도적으로 단순 라우터 구조를 택했습니다.
- **Stage 7**: 비즈니스 규칙(할인율·최소주문·중복 검사)과 저장소 교체(SQLite ↔ In-Memory)가 필요한 실무 상황을 가정해 `Middleware → Controller → Service → Repository`로 정석 분리했습니다.

### ADR-005: 왜 CI/CD에 37개 화면 Headless Chromium + 실행위 E2E + Docker 스모크를 포함했는가?
- `lint · typecheck · build · test`만으로는 SVG 라벨-노드 겹침, 텍스트 잘림, 경쟁 Primary CTA, 모바일 390px 전 화면 가로 넘침, 새로고침 영속성, 컨테이너 런타임 깨짐을 잡을 수 없습니다.
- `.github/workflows/ci.yml`은 매 push/PR마다 3개 잡(`verify` · `browser-ui-gate` · `docker-smoke`)을 실행해 실제 프로덕션 서버·37개 화면(데스크톱 + 모바일 11개 전 화면)·Stage 0~7 전 단계 실행위 E2E 10종·멀티스테이지 Docker 컨테이너 `/api/health`까지 전수 검증합니다.
