import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';

interface FlowNode {
  id: string;
  order: number;
  title: string;
  shortRole: string;
  metaphor: string;
  whyHere: string;
  stageId: number;
  stageLabel: string;
}

type ScenarioId = 'happy' | 'ratelimit' | 'auth' | 'idempotent';

interface ScenarioDef {
  id: ScenarioId;
  label: string;
  badge: string;
  statusCode: number;
  summary: string;
  stopAtNodeId: string | null;
  stopType: 'ok' | 'error' | 'replay';
}

const FLOW_NODES: FlowNode[] = [
  {
    id: 'client',
    order: 1,
    title: '브라우저 (Client)',
    shortRole: 'HTTP 요청 생성',
    metaphor: '손님이 "50,000원 결제하기" 버튼을 눌러 주문서(HTTP POST)를 보냅니다.',
    whyHere:
      '모든 백엔드 여정의 출발점입니다. 클라이언트는 신뢰할 수 없는 외부 환경이므로 화면 검증만 믿으면 안 됩니다.',
    stageId: 0,
    stageLabel: 'Stage 0 · HTTP & DB',
  },
  {
    id: 'ratelimit',
    order: 2,
    title: 'Rate Limiter',
    shortRole: '429 폭주 차단',
    metaphor: '가게 문 앞 안전요원. 1초에 100번씩 들어오려는 손님을 입구에서 막습니다.',
    whyHere:
      '가장 앞단에 둬야 합니다. 폭주·디도스 요청이 인증 서명 검증이나 DB 쿼리까지 닿기 전에 0.1ms 만에 429로 잘라내 서버를 보호합니다.',
    stageId: 6,
    stageLabel: 'Stage 6 · Rate Limit',
  },
  {
    id: 'cors',
    order: 3,
    title: 'CORS · Event Loop',
    shortRole: '출처 검사 · 논블로킹',
    metaphor: '출입 명부 확인 & 1인 셰프가 주문서를 막힘없이 넘겨주는 작업대.',
    whyHere:
      '허용된 출처(Origin)만 통과시키고, 무거운 작업은 Worker Thread로 빼서 다른 손님 요청이 얼어붙지 않게 유지합니다.',
    stageId: 1,
    stageLabel: 'Stage 1 · CORS & Loop',
  },
  {
    id: 'auth',
    order: 4,
    title: 'JWT 인증 (Auth)',
    shortRole: '401 신원 검증',
    metaphor: '위조 방지 도장이 찍힌 입장권(JWT)을 검사해 진짜 회원인지 확인합니다.',
    whyHere:
      '비즈니스 로직이나 DB에 들어가기 직전에 신원을 확정해야, 로그인 안 된 요청이 민감한 데이터를 건드리지 못합니다.',
    stageId: 2,
    stageLabel: 'Stage 2 · JWT & Refresh',
  },
  {
    id: 'layers',
    order: 5,
    title: 'Controller → Service',
    shortRole: '계층 분리 · DI',
    metaphor: '카운터 직원(Controller)이 주문서를 정리해 주방 셰프(Service)에게 넘깁니다.',
    whyHere:
      'HTTP 처리와 비즈니스 규칙, DB 저장을 분리해야 DB를 바꿔도 로직이 안 깨지고 단위 테스트가 1ms 만에 돌아갑니다.',
    stageId: 7,
    stageLabel: 'Stage 7 · 계층 분리 & DI',
  },
  {
    id: 'idempotency',
    order: 6,
    title: 'Idempotency-Key',
    shortRole: '이중 결제 방어',
    metaphor: '주문 번호표 확인! "어? 아까 이미 결제한 번호표네!" 하고 중복 결제를 막습니다.',
    whyHere:
      '돈이 빠져나가는 DB 트랜잭션 직전에 검사해야, 네트워크 재시도로 같은 결제가 2번 실행되는 사고를 원천 봉쇄합니다.',
    stageId: 5,
    stageLabel: 'Stage 5 · 멱등성',
  },
  {
    id: 'cache',
    order: 7,
    title: 'Cache · Singleflight',
    shortRole: 'DB 부하 방어',
    metaphor: '자주 찾는 메뉴판은 냉동창고(DB) 대신 카운터 옆 메모장(캐시)에서 0.1ms 만에 꺼냅니다.',
    whyHere:
      '읽기 트래픽을 DB 앞에서 흡수하고, 캐시가 비는 순간 몰려오는 요청을 1개로 합쳐(Singleflight) DB 마비를 막습니다.',
    stageId: 6,
    stageLabel: 'Stage 6 · Cache',
  },
  {
    id: 'tx',
    order: 8,
    title: 'Transaction · Lock',
    shortRole: 'ACID 동시성 보호',
    metaphor: 'ATM 2대에서 동시에 출금해도 잔액이 꼬이지 않게 한 사람씩 줄 세워 처리합니다.',
    whyHere:
      '잔액 차감·재고 감소처럼 여러 요청이 같은 행을 동시에 수정할 때, 원자적 트랜잭션과 락으로 데이터 정합성 100%를 지킵니다.',
    stageId: 4,
    stageLabel: 'Stage 4 · 트랜잭션 & 락',
  },
  {
    id: 'db',
    order: 9,
    title: 'B-Tree Index · DB',
    shortRole: '영구 저장 · 고속 조회',
    metaphor: '책 목차(인덱스)로 10만 건 중 원하는 행을 0.01ms 만에 찾아 디스크 장부에 영구 기록!',
    whyHere:
      '서버가 재부팅돼도 사라지지 않는 진실의 원천(Source of Truth)입니다. 인덱스가 있어야 데이터가 쌓여도 속도가 유지됩니다.',
    stageId: 3,
    stageLabel: 'Stage 3 · 인덱스',
  },
  {
    id: 'pubsub',
    order: 10,
    title: 'Pub/Sub · 응답 반환',
    shortRole: '멀티노드 알림 · 201',
    metaphor: '결제 완료 방송을 1호점·2호점 서버 전체에 알리고, 손님에게 영수증(201)을 건넵니다.',
    whyHere:
      'DB 커밋이 확정된 뒤 외부 알림과 다중 서버 동기화를 발행해야, 실패한 거래에 대한 가짜 알림이 나가지 않습니다.',
    stageId: 6,
    stageLabel: 'Stage 6 · Pub/Sub',
  },
];

const SCENARIOS: ScenarioDef[] = [
  {
    id: 'happy',
    label: '✅ 정상 결제 1건 전체 통과',
    badge: '201 Created',
    statusCode: 201,
    summary: '입구 방어 → 인증 → 계층 분리 → 멱등성/트랜잭션 → DB 영구 저장 → Pub/Sub 알림까지 10단계를 모두 통과합니다.',
    stopAtNodeId: null,
    stopType: 'ok',
  },
  {
    id: 'ratelimit',
    label: '🔥 초당 폭주 요청 차단',
    badge: '429 Blocked',
    statusCode: 429,
    summary: '2번 Rate Limiter에서 즉시 429로 차단! 뒤쪽 인증·비즈니스 로직·DB는 단 1번도 실행되지 않아 서버가 살아남습니다.',
    stopAtNodeId: 'ratelimit',
    stopType: 'error',
  },
  {
    id: 'auth',
    label: '🔐 변조된 JWT 토큰 차단',
    badge: '401 Unauthorized',
    statusCode: 401,
    summary: '4번 JWT 서명 검증에서 위조가 발각되어 즉시 401 반환! Service와 DB는 아예 접근하지 못합니다.',
    stopAtNodeId: 'auth',
    stopType: 'error',
  },
  {
    id: 'idempotent',
    label: '♻️ 네트워크 재시도(중복 결제) 방어',
    badge: '200 Replayed',
    statusCode: 200,
    summary: '6번 Idempotency-Key 검사에서 "이미 처리된 주문 번호표"임을 확인하고 기존 영수증을 바로 반환! DB 중복 출금 0원.',
    stopAtNodeId: 'idempotency',
    stopType: 'replay',
  },
];

interface ArchitectureMapViewProps {
  onSelectStage: (stageId: number) => void;
}

export function ArchitectureMapView({ onSelectStage }: ArchitectureMapViewProps) {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('happy');
  const [activeIndex, setActiveIndex] = useState<number>(FLOW_NODES.length - 1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('layers');

  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0]!;
  const stopIdx = scenario.stopAtNodeId
    ? FLOW_NODES.findIndex((n) => n.id === scenario.stopAtNodeId)
    : FLOW_NODES.length - 1;
  const maxStepIdx = stopIdx >= 0 ? stopIdx : FLOW_NODES.length - 1;

  useEffect(() => {
    if (!isPlaying) return;
    if (activeIndex >= maxStepIdx) {
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setActiveIndex((prev) => {
        const next = prev + 1;
        const nextNode = FLOW_NODES[next];
        if (nextNode) setSelectedNodeId(nextNode.id);
        return next;
      });
    }, 340);
    return () => clearTimeout(timer);
  }, [isPlaying, activeIndex, maxStepIdx]);

  const playScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setActiveIndex(0);
    setSelectedNodeId(FLOW_NODES[0]?.id ?? 'client');
    setIsPlaying(true);
  };

  const selectedNode = FLOW_NODES.find((n) => n.id === selectedNodeId) ?? FLOW_NODES[0]!;

  const getNodeState = (idx: number): 'passed' | 'current' | 'blocked' | 'replayed' | 'skipped' => {
    if (idx > maxStepIdx) return 'skipped';
    if (idx > activeIndex) return 'skipped';
    if (idx === maxStepIdx && activeIndex >= maxStepIdx) {
      if (scenario.stopType === 'error') return 'blocked';
      if (scenario.stopType === 'replay') return 'replayed';
    }
    if (idx === activeIndex && isPlaying) return 'current';
    return 'passed';
  };

  return (
    <div>
      <header className="hero">
        <div className="hero-kicker">
          <Compass size={14} /> BIG PICTURE · 전체 백엔드 아키텍처 지도
        </div>
        <h1>버튼 한 번을 누르면, 백엔드 10단계가 어떻게 하나로 이어질까?</h1>
        <p>
          백엔드 개념은 따로 외우면 헷갈리지만, <strong>요청 1건이 입구에서 DB까지 흘러가는 순서</strong>로
          보면 단번에 이해됩니다. 아래 시나리오를 재생해 각 계층이 왜 그 자리에 있는지 눈으로
          확인하고, 궁금한 블록을 눌러 바로 실습으로 들어가보세요.
        </p>
      </header>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Interactive Flow · 실시간 요청 여정 시뮬레이터</div>
            <h2 className="section-title">정상 통과 vs 입구·인증·멱등성 조기 차단 흐름 비교</h2>
            <p className="section-subtitle">
              시나리오 버튼을 누르면 신호가 실제로 단계별로 이동하며 어디서 통과하고 어디서 차단되는지
              보여줍니다.
            </p>
          </div>
          <button
            type="button"
            className="btn sm"
            onClick={() => playScenario(scenarioId)}
            disabled={isPlaying}
          >
            {isPlaying ? <RotateCcw size={13} /> : <Play size={13} />} 다시 재생
          </button>
        </div>

        <div className="preset-row">
          {SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              className={`btn ${
                scenarioId === sc.id
                  ? sc.stopType === 'error'
                    ? 'danger'
                    : sc.stopType === 'replay'
                      ? 'warn'
                      : 'primary'
                  : ''
              }`}
              onClick={() => playScenario(sc.id)}
            >
              {sc.label} ({sc.badge})
            </button>
          ))}
        </div>

        <div
          className={`status-banner ${scenario.stopType === 'error' ? 'error' : 'ok'}`}
          style={
            scenario.stopType === 'replay'
              ? { background: 'var(--warn-soft)', border: '1px solid #fde68a', color: '#92400e' }
              : undefined
          }
        >
          <span>{scenario.summary}</span>
          <span>HTTP {scenario.statusCode}</span>
        </div>

        <div className="arch-flow-grid" role="region" aria-label="전체 백엔드 아키텍처 파이프라인">
          {FLOW_NODES.map((node, idx) => {
            const state = getNodeState(idx);
            const isSelected = node.id === selectedNode.id;
            return (
              <div key={node.id} className="arch-node-wrap">
                <button
                  type="button"
                  className={`arch-node ${state} ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedNodeId(node.id)}
                >
                  <div className="arch-node-top">
                    <span className="arch-step-badge">{node.order}</span>
                    <span className="arch-state-icon">
                      {state === 'blocked' ? (
                        <XCircle size={15} />
                      ) : state === 'replayed' ? (
                        <ShieldAlert size={15} />
                      ) : state === 'passed' || state === 'current' ? (
                        <CheckCircle2 size={15} />
                      ) : null}
                    </span>
                  </div>
                  <div className="arch-node-title">{node.title}</div>
                  <div className="arch-node-role">{node.shortRole}</div>
                  <div className="arch-node-stage">{node.stageLabel}</div>
                </button>
                {idx < FLOW_NODES.length - 1 && (
                  <div
                    className={`arch-connector ${idx < activeIndex && idx < maxStepIdx ? 'lit' : ''}`}
                    aria-hidden="true"
                  >
                    →
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="arch-detail-box">
          <div>
            <div className="section-step">
              선택된 계층 #{selectedNode.order} · {selectedNode.stageLabel}
            </div>
            <h3 style={{ margin: '4px 0 8px', fontSize: '18px', fontWeight: 800 }}>
              {selectedNode.title} — {selectedNode.shortRole}
            </h3>
            <p style={{ margin: '0 0 8px', fontSize: '14px', color: 'var(--ink)' }}>
              <strong>🧒 초등학생 비유:</strong> {selectedNode.metaphor}
            </p>
            <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--ink-sub)' }}>
              <strong>🏛️ 왜 꼭 이 순서에 있어야 하나요?:</strong> {selectedNode.whyHere}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => onSelectStage(selectedNode.stageId)}
            >
              {selectedNode.stageLabel} 실습하기 <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">
              <Sparkles size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              Architecture Evolution · 초보자에서 시니어로 아키텍처가 커지는 3단계 이유
            </div>
            <h2 className="section-title">처음부터 복잡하게 나누지 않습니다 — 문제가 생길 때마다 분리합니다</h2>
          </div>
        </div>
        <div className="checkpoint-grid">
          <div className="checkpoint-card">
            <h4>1단계 · 입문 (Stage 0~1)</h4>
            <p>
              <strong>"일단 동작하게 연결"</strong>: 브라우저 → HTTP → 서버 → SQLite DB 연결과
              CORS/Event Loop 이해. 이때는 파일이 단순해도 충분합니다.
            </p>
          </div>
          <div className="checkpoint-card">
            <h4>2단계 · 실무 중급 (Stage 2~3, 7)</h4>
            <p>
              <strong>"변경·테스트·성능 분리"</strong>: 기능이 늘어나면 Middleware · Controller ·
              Service · Repository로 역할을 분리해 테스트를 1ms로 만들고, 인증과 DB 인덱스를
              잡습니다.
            </p>
          </div>
          <div className="checkpoint-card">
            <h4>3단계 · 시니어 (Stage 4~6)</h4>
            <p>
              <strong>"돈과 장애를 막는 분산 방어"</strong>: 동시성 락(트랜잭션), 이중결제
              차단(멱등키), 캐시 스탬피드(Singleflight), Rate Limit, 멀티노드 Pub/Sub으로 트래픽
              100배에도 버팁니다.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
