# Backend Visual Lab — 0부터 시니어까지 눈으로 이해하는 백엔드 실습실

> **"초등학생도 이해할 수 있게 설명할 수 있어야 진짜 내 지식이다."** (파인만 기법)

프론트엔드 개발자가 백엔드 지식 0에서 시작해, **실제 Node.js 서버와 실제 데이터베이스에서 직접 장애를 터뜨리고 한 단계씩 고치며 시니어 수준의 백엔드 아키텍처까지 체화**하기 위해 만든 인터랙티브 실습 저장소입니다.

가짜 프론트엔드 시뮬레이션(`setTimeout`)을 쓰지 않고, 모든 단계가 **실제 서버 + 실제 DB + 자동화된 통합 테스트**로 동작합니다.

---

## 빠른 실행 (Docker 없이 10초 실행)

- **요구사항**: Node.js `>= 22.5` (내장 `node:sqlite` 사용 — 별도 네이티브 빌드 불필요)

```bash
npm install
npm run dev
```

- 시각화 웹: `http://localhost:5173`
- 실제 백엔드 API 서버: `http://localhost:4000`
- 통합 테스트 실행: `npm test`
- 전체 타입체크 & 빌드: `npm run typecheck && npm run build`

---

## 전체 흐름 지도 & 8단계 학습 로드맵 (Overview + Stage 0 → Stage 7)

> 이 프로젝트의 계층 분리 기준·DI 테스트 격리·확장 전략은 [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)에 정리되어 있습니다.

| Stage | 비유 | 다루는 핵심 개념 | 상태 |
| :--- | :--- | :--- | :---: |
| **Overview** | 전체 아키텍처 흐름 지도 | 요청 1건이 입구(429)→인증(401)→계층→멱등성→락→DB→Pub/Sub까지 흐르는 10단계 시뮬레이터 | **LIVE** |
| **Stage 0** | 식당 주문과 주방 장부 | HTTP Method/Path · 상태코드(200/201/400/404) · 서버 검증 · SQLite 영속성 · Parameterized Query | **LIVE** |
| **Stage 1** | 출입 명부 & 1인 셰프 주방 | CORS/Preflight · Node.js Event Loop · CPU 블로킹 장애 재현 · `worker_threads` 오프로드 | **LIVE** |
| **Stage 2** | 놀이공원 팔찌 vs 도장 티켓 | HMAC-SHA256 JWT · 서명 변조 탐지 · Refresh Token Rotation · 동시 401 갱신 Race Condition | **LIVE** |
| **Stage 3** | 목차 없는 책 vs 목차 있는 책 | SQL 10만 행 Full Scan vs B-Tree Index · `EXPLAIN QUERY PLAN` 실측 비교 | **LIVE** |
| **Stage 4** | ATM 2대에서 동시에 출금하기 | 트랜잭션(ACID) · Lost Update 동시성 버그 · 낙관적 락 vs 원자적 트랜잭션 | **LIVE** |
| **Stage 5** | 엘리베이터 버튼 & 주문 번호표 | 멱등성(`Idempotency-Key`) · 중복 결제 재현 & In-Flight Coalescing 방어 | **LIVE** |
| **Stage 6** | 냉동창고(DB) vs 카운터 메모장 | Cache Stampede vs Singleflight · Token Bucket Rate Limit(429) · 다중 노드 Pub/Sub | **LIVE** |
| **Stage 7** | 1인 분식집 vs 4계층 레스토랑 | Middleware · Controller · Service · Repository 분리 & 실시간 DI 저장소 스왑(SQLite ↔ In-Memory) | **LIVE** |

---

## 설계 원칙

1. **4계단 학습 흐름**: ① 초등학생 1분 비유 → ② 실제 서버·DB 라이브 실험실 → ③ 비유↔실제 코드 1:1 해부 → ④ 시니어 트레이드오프 & 자동 테스트
2. **Strict TypeScript**: `server`, `web` 모두 `"strict": true`, `"noUncheckedIndexedAccess": true`, `any` 0건 유지
3. **한 단계씩 체화**: 한 번에 7단계를 생성하지 않고, Stage별로 개념 이해 → 직접 구현 → 테스트 통과 → 시각화로 누적합니다.
