# Backend Visual Lab — 아키텍처 설계 및 분리 이유 (ADR)

이 문서는 **왜 `backend-visual-lab`을 지금의 구조로 나누었는지**와 **실무 백엔드가 어떤 계층과 흐름으로 설계되는지**를 정리한 아키텍처 기준서입니다.

---

## 1. 전체 End-to-End 요청 흐름 (Big Picture)

실제 프로덕션 백엔드에서 사용자가 결제 버튼 1번을 누르면, 우리가 Stage 0~7에서 배운 8개 개념은 아래와 같은 단일 파이프라인으로 이어집니다.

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

## 2. 이 프로젝트의 워크스페이스 분리 이유

```text
backend-visual-lab/
├── server/   # 실제 Node.js + Hono + SQLite 백엔드 (포트 4000)
│   └── src/
│       ├── db/sqlite.ts                  # DB 초기화 및 SQL 실행 계측
│       ├── app.ts                        # Composition Root (DI 조립)
│       ├── index.ts                      # HTTP 포트 바인딩
│       └── stages/
│           ├── stage0~6-*.ts             # 각 메커니즘별 집중 실습 모듈
│           └── stage7-architecture/      # 4계층 분리 + DI 정석 레퍼런스
│               ├── types.ts              # 도메인 타입 & Repository 인터페이스
│               ├── middleware.ts         # 횡단 관심사 (Request ID, 응답 시간)
│               ├── controller.ts         # HTTP 파싱 & 상태코드 변환
│               ├── service.ts            # 순수 비즈니스 규칙 (HTTP/SQL 무지)
│               ├── repository.ts         # SQLite vs In-Memory 어댑터 구현
│               └── index.ts              # DI 조립
└── web/      # React 19 + Vite 시각화 클라이언트 (포트 5173, /api -> :4000 프록시)
```

### ADR-001: 왜 `server`와 `web`을 분리했는가?
* **실제 네트워크 경계 체감**: 프론트엔드(`:5173`)와 백엔드(`:4000`)가 별도 프로세스로 떠야 실제 HTTP 요청·상태코드·CORS·지연시간·서버 재시작 영속성을 속임수 없이 체감할 수 있습니다.

### ADR-002: 왜 `createApp(db)`로 DB를 외부 주입(DI)했는가?
* **운영/테스트 DB 완전 격리**: [index.ts](../server/src/index.ts)에서는 디스크 파일(`server/data/lab.db`)을 주입하고, Vitest 테스트에서는 `createDatabase(':memory:')`를 주입합니다.
* 덕분에 테스트를 100번 돌려도 실제 실습 DB가 오염되지 않고, 26개 통합 테스트가 2초 안에 끝납니다.

### ADR-003: 왜 Docker 대신 Node 22 내장 `node:sqlite`로 시작했는가?
* **0마찰 학습 우선**: Docker 설치·컨테이너 오류 때문에 백엔드 입문 단계에서 지치는 문제를 없애기 위해 `npm install && npm run dev` 10초 실행을 1차 목표로 잡았습니다.
* **교체 가능한 경계**: `Stage 7`의 `CouponRepository` 인터페이스처럼 저장소를 인터페이스 뒤에 숨겼기 때문에, 추후 PostgreSQL/Redis 구현체로 확장할 때 비즈니스 로직(`Service`)을 건드리지 않고 어댑터만 추가할 수 있습니다.

### ADR-004: 언제 4계층으로 나누고, 언제 나누지 않는가?
* **Stage 0~5**: 학습자가 한 화면에서 요청→SQL 흐름을 직관적으로 따라가야 하므로 의도적으로 단순 라우터 구조를 택했습니다.
* **Stage 7**: 비즈니스 규칙(할인율·최소주문·중복 검사)과 저장소 교체(SQLite ↔ In-Memory)가 필요한 실무 상황을 가정해 `Middleware → Controller → Service → Repository`로 정석 분리했습니다.
