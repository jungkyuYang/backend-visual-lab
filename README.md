# Backend Visual Lab — 0부터 시니어까지 눈으로 이해하는 백엔드 설계 & 실습실

[![CI](https://github.com/jungkyuYang/backend-visual-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/jungkyuYang/backend-visual-lab/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.5-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Docker](https://img.shields.io/badge/Docker-Multi--Stage-2496ED?logo=docker&logoColor=white)](./Dockerfile)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

> **"초등학생도 이해할 수 있게 설명할 수 있어야 진짜 내 지식이다."** (파인만 기법)

백엔드 지식 0에서 시작해 **① 실전 서비스 6종(쇼핑몰·결제·게임·토스급·채팅/SNS·티켓팅)을 6단계 순서대로 직접 설계**하고, **② 실제 Node.js + Hono + SQLite 서버에서 장애를 직접 터뜨리고 고치며 시니어 수준의 백엔드 아키텍처까지 체화**하기 위해 만든 인터랙티브 시각화 플랫폼입니다.

가짜 `setTimeout` 프론트엔드 시뮬레이션을 쓰지 않고, 모든 단계가 **3-워크스페이스 단방향 의존성(`shared ← server / web / e2e`) + 실제 서버·DB + 15종 데이터 연동 SVG 모델 + 3-Job CI/CD(ESLint · TypeScript · Build · 43개 통합/적합도/규칙 테스트 · 37개 데스크톱/모바일 전 화면 + Stage 0~7 실행위 E2E 게이트 · 멀티스테이지 Docker 빌드/헬스체크 스모크)**로 동작합니다.

---

## 화면 미리보기 (Interactive Visual Models)

| 1. 6대 실전 도메인 · 6단계 설계 가이드 | 2. 요구사항 토글 → 실시간 변형 아키텍처 SVG |
| :---: | :---: |
| ![6단계 실전 설계 가이드](./docs/images/01-blueprint-studio.png) | ![요구사항 연동 변형 SVG](./docs/images/02-morphing-architecture.png) |
| **3. 실전 ERD 모델링 & 복사 가능한 핵심 SQL** | **4. 요청 1건의 10단계 End-to-End 패킷 토폴로지** |
| ![ERD 및 실전 SQL](./docs/images/03-erd-and-sql.png) | ![10단계 전체 흐름 지도](./docs/images/04-overview-topology.png) |

---

## 빠른 실행

### 1) 로컬 개발 (Docker 없이 10초 실행)
- **요구사항**: Node.js `>= 22.5` (내장 `node:sqlite` 사용 — 별도 네이티브 빌드 불필요)

```bash
npm install
npm run dev
```

- **시각화 웹 UI**: `http://localhost:5173`
- **실제 백엔드 API 서버**: `http://localhost:4000` (`/api/health`)

### 2) 프로덕션 단일 서버 / Docker 실행
```bash
# Node.js 단일 서버 (빌드된 web/dist + /api/* 동시 서빙)
npm run build && npm start

# 또는 Docker Compose (멀티스테이지 Node 22 non-root 컨테이너 + SQLite 볼륨)
docker compose up --build
```

### 3) 5-Gate 전체 품질·E2E 검증 (로컬 = GitHub Actions CI 동일 기준)
```bash
npm run qa:all
# = npm run lint (--max-warnings 0, 전 워크스페이스 & scripts)
# + npm run typecheck (shared · server · web)
# + npm run build (shared · server · web)
# + npm test (Vitest 43개 통합·아키텍처 적합도·계약·UI 규칙 테스트)
# + npm run qa:ui (실프로덕션 빌드 기동 + Headless Chromium 37개 데스크톱/모바일 전 화면 + Stage 0~7 실행위 E2E 10종)
```

---

## 처음 보는 분을 위한 4-파트 학습 흐름 (STEP A → D)

> 이 프로젝트의 3-워크스페이스 의존성 분리·DI 테스트 격리·ADR은 [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)에 정리되어 있습니다.

### STEP A · 여기서 시작! (큰 그림 & 실전 설계 — Top-Down)

| 메뉴 | 핵심 내용 | 시각화 모델 |
| :--- | :--- | :--- |
| **1. 실전 설계 가이드 (6단계 따라하기)** | **쇼핑몰 · 결제/송금 · 웹 게임 · 토스급 핀테크 · 실시간 채팅/SNS · 콘서트 티켓팅/예약** 6대 사례를 `1. 서비스·비유 → 2. 요구사항·흐름도 → 3. 아키텍처·패턴 기준 → 4. DB(ERD)·실전 SQL → 5. 치명적 함정·방어책 → 6. 스택·Scale-Up/Out·맨땅 DevOps·30초 퀴즈(18문항)` 순서대로 학습 (`1단계씩 따라가기` / `6단계 전체 보기` + 사이드바 학습 진도 트래커) | 요구사항 연동 변형 SVG · 아키텍처 스펙트럼 SVG · ERD 관계도 SVG · Scale-Up/Out SVG · CI/CD 롤백 파이프라인 SVG |
| **2. 전체 흐름 지도 (Overview)** | 사용자가 버튼 1번을 누를 때 `429 Rate Limit → CORS/Loop → 401 JWT → 4-Layer DI → 멱등성 → 캐시 → 트랜잭션 락 → B-Tree DB → Pub/Sub`까지 흐르는 10단계 패킷 여정 | 실시간 패킷 이동 토폴로지 SVG |
| **3. 필수 개념·패턴 도감 (Field Guide)** | **MVC → 3-Layer → Hexagonal 진화**, **GoF 백엔드 핵심 6패턴**, **ORM vs Raw SQL & N+1 쿼리 폭탄**, **REST · GraphQL · gRPC · SSE · WebSocket**, **Session · JWT · OAuth 2.0**, **DDD(Entity/VO/Aggregate) & DTO 분리** | MVC→Hexagonal 진화 SVG · 5대 통신 프로토콜 비교 SVG |

### STEP B~D · 실제 서버·DB 장애 재현 & 해결 실습 (Stage 0 → Stage 7 — Bottom-Up)

| 파트 | Stage | 초등학생 비유 | 다루는 핵심 개념 (실제 API + SQLite) |
| :--- | :--- | :--- | :--- |
| **STEP B · 기초 원리** | **Stage 0** | 식당 주문과 주방 장부 | HTTP Method/Path · 상태코드(200/201/400/404) · 서버 검증 · SQLite 영속성 · Parameterized Query |
| **STEP B · 기초 원리** | **Stage 1** | 출입 명부 & 1인 셰프 주방 | CORS/Preflight · Node.js Event Loop · CPU 블로킹 장애 재현 · `worker_threads` 오프로드 |
| **STEP B · 기초 원리** | **Stage 2** | 놀이공원 팔찌 vs 도장 티켓 | HMAC-SHA256 JWT · 서명 변조 탐지 · Refresh Token Rotation · 5-Way 동시 갱신 Single-Flight |
| **STEP C · 데이터·동시성** | **Stage 3** | 목차 없는 책 vs 목차 있는 책 | SQL 10만 행 Full Scan vs B-Tree Index · `EXPLAIN QUERY PLAN` 실측 비교 |
| **STEP C · 데이터·동시성** | **Stage 4** | ATM 2대에서 동시에 출금하기 | 트랜잭션(ACID) · Lost Update 동시성 버그 · 낙관적 락 vs 원자적 트랜잭션 |
| **STEP C · 데이터·동시성** | **Stage 5** | 엘리베이터 버튼 & 주문 번호표 | 멱등성(`Idempotency-Key`) · 중복 결제 재현 & In-Flight Coalescing 200 Replay 방어 |
| **STEP D · 확장·아키텍처** | **Stage 6** | 냉동창고(DB) vs 카운터 메모장 | Cache Stampede vs Singleflight · Token Bucket Rate Limit(429) · 멀티노드 Pub/Sub |
| **STEP D · 확장·아키텍처** | **Stage 7** | 1인 분식집 vs 4계층 레스토랑 | Middleware · Controller · Service · Repository 분리 & 실시간 DI 저장소 스왑(SQLite ↔ In-Memory) |

---

## 핵심 엔지니어링 기준

1. **단일 진실 원천 (3-Workspace DAG)**: `@backend-visual-lab/shared`에 DTO·API 에러 계약·UI 품질 규칙을 집중해 `server`, `web`, `scripts` 간 중복 타입과 규칙 드리프트를 0으로 제거했습니다.
2. **운영 수준 서버 가드레일**: 환경변수 유효성 검증(`config/env.ts`), `X-Request-Id` 추적 및 보안 헤더 미들웨어, `AppError` 기반 중앙 에러 처리, `SIGINT/SIGTERM` Graceful Shutdown, 멀티스테이지 non-root `Dockerfile`을 갖췄습니다.
3. **3-Job 풀스택 CI/CD (로컬 = 원격 동일 검증)**: GitHub Actions에서 `lint(--max-warnings 0) · typecheck · build · Vitest 43건(실행 가능한 아키텍처 적합도 함수 5종 포함)` 통과 후 **① 실제 프로덕션 서버 + Headless Chromium 37개 데스크톱/모바일 전 화면 구조 결함 0건 + Stage 0~7 전 단계 실행위 E2E 10종(SQLite 쓰기·새로고침 영속성·10만 행 B-Tree·원자적 락·멱등성·Singleflight·DI 스왑 등)**과 **② 멀티스테이지 Docker 빌드·컨테이너 `/api/health` 스모크**까지 자동 검증합니다.
