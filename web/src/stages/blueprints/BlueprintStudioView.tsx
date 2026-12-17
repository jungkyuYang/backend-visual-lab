import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Database,
  Gamepad2,
  Layers,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

import {
  BlueprintTopologySvg,
  type BlueprintEdgeItem,
  type BlueprintNodeItem,
} from '../../components/visuals/BlueprintTopologySvg';

type DomainId = 'ecommerce' | 'payment' | 'minigame' | 'toss-scale';

interface RequirementOption {
  id: string;
  label: string;
  shortTag: string;
  userPromptQuote: string;
  whyItChangesDesign: string;
  addedComponents: string[];
  tradeOff: string;
  relatedStageId: number;
}

interface DomainSummary {
  id: DomainId;
  badge: string;
  title: string;
  userRequestQuote: string;
  oneLineEssence: string;
  readWriteRatio: string;
  topPriority: string;
  defaultRequirements: string[];
  requirements: RequirementOption[];
}

interface TableSchemaSpec {
  tableName: string;
  purpose: string;
  columns: string[];
  keyDesignNote: string;
}

interface ScalePhaseSpec {
  phase: string;
  trafficLabel: string;
  architectureSummary: string;
  doNow: string;
  doNotOverEngineer: string;
}

interface EvaluatedRisk {
  id: string;
  severity: 'critical' | 'high';
  trapTitle: string;
  whatGoesWrong: string;
  mustHandleTitle: string;
  mustHandleDetail: string;
  triggeredBy: string[];
  relatedStageId: number;
  relatedStageLabel: string;
  amplified: boolean;
}

interface ArchitectureDecisionDelta {
  requirementId: string;
  requirementLabel: string;
  whyItChangesDesign: string;
  addedComponents: string[];
  tradeOff: string;
  relatedStageId: number;
}

interface BlueprintEvaluation {
  domain: {
    id: DomainId;
    badge: string;
    title: string;
    userRequestQuote: string;
    oneLineEssence: string;
    kidMetaphorTitle: string;
    kidMetaphorDetail: string;
    readWriteRatio: string;
    topPriority: string;
    schemas: TableSchemaSpec[];
    scalePhases: ScalePhaseSpec[];
  };
  enabledRequirements: string[];
  complexityTier: 'mvp-single' | 'growth-hardened' | 'distributed-scale';
  complexityLabel: string;
  complexitySummary: string;
  activeNodeCount: number;
  totalNodeCount: number;
  nodes: BlueprintNodeItem[];
  edges: BlueprintEdgeItem[];
  decisions: ArchitectureDecisionDelta[];
  risks: EvaluatedRisk[];
}

interface BlueprintStudioViewProps {
  onSelectStage: (stageId: number) => void;
}

function DomainIcon({ id }: { id: DomainId }) {
  switch (id) {
    case 'ecommerce':
      return <ShoppingBag size={18} />;
    case 'payment':
      return <CreditCard size={18} />;
    case 'minigame':
      return <Gamepad2 size={18} />;
    case 'toss-scale':
      return <Building2 size={18} />;
  }
}

export function BlueprintStudioView({ onSelectStage }: BlueprintStudioViewProps) {
  const [domains, setDomains] = useState<DomainSummary[]>([]);
  const [selectedDomainId, setSelectedDomainId] = useState<DomainId>('ecommerce');
  const [enabledReqs, setEnabledReqs] = useState<string[]>(['pg_payment']);
  const [evaluation, setEvaluation] = useState<BlueprintEvaluation | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runEvaluate = useCallback(async (domainId: DomainId, reqs?: string[]) => {
    try {
      const res = await fetch('/api/blueprints/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domainId,
          enabledRequirements: reqs,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { ok: boolean; evaluation: BlueprintEvaluation };
      setEvaluation(data.evaluation);
      setEnabledReqs(data.evaluation.enabledRequirements);
      setError(null);
    } catch {
      setError('백엔드 Blueprint 평가 서버(localhost:4000)에 연결하지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/blueprints');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { ok: boolean; domains: DomainSummary[] };
        if (!active) return;
        setDomains(data.domains);
        const first = data.domains[0];
        if (first) {
          setSelectedDomainId(first.id);
          await runEvaluate(first.id, first.defaultRequirements);
        }
      } catch {
        if (!active) return;
        setError('백엔드 Blueprint 목록 API(localhost:4000)에 연결하지 못했습니다.');
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [runEvaluate]);

  const activeDomainSummary = domains.find((d) => d.id === selectedDomainId);

  const handleSelectDomain = (domain: DomainSummary) => {
    setSelectedDomainId(domain.id);
    setSelectedNodeId(null);
    void runEvaluate(domain.id, domain.defaultRequirements);
  };

  const handleToggleReq = (reqId: string) => {
    const next = enabledReqs.includes(reqId)
      ? enabledReqs.filter((id) => id !== reqId)
      : [...enabledReqs, reqId];
    void runEvaluate(selectedDomainId, next);
  };

  const handlePresetMvp = () => {
    void runEvaluate(selectedDomainId, []);
  };

  const handlePresetFullScale = () => {
    if (!activeDomainSummary) return;
    void runEvaluate(
      selectedDomainId,
      activeDomainSummary.requirements.map((r) => r.id),
    );
  };

  const selectedNode =
    evaluation?.nodes.find((n) => n.id === selectedNodeId) ??
    evaluation?.nodes.find((n) => n.active && n.zone === 'app') ??
    evaluation?.nodes[0] ??
    null;

  return (
    <div>
      {/* Hero */}
      <header className="stage-hero">
        <span className="stage-eyebrow">
          <Sparkles size={13} /> REAL-WORLD SYSTEM DESIGN · 요구사항 기반 실전 아키텍처 설계
        </span>
        <h2>&ldquo;나 쇼핑몰 / 결제 / 게임 / 토스급 서비스 만들고 싶어!&rdquo;</h2>
        <p>
          누군가 갑자기 서비스를 만들어 달라고 했을 때, 시니어 백엔드 개발자는 바로 코드를 짜지
          않습니다. <strong>요구사항을 먼저 쪼개고</strong>, 요구사항이 하나씩 붙을 때마다
          <strong> 설계·DB·방어막·확장성이 어떻게 달라지는지</strong>를 결정합니다. 아래 4가지
          실전 사례에서 요구사항을 직접 켜고 끄며 아키텍처가 변하는 모습을 확인해보세요.
        </p>
      </header>

      {error && (
        <div className="status-banner err" style={{ marginBottom: '20px' }}>
          <span>{error}</span>
          <span>OFFLINE</span>
        </div>
      )}

      {/* Domain Selector Cards */}
      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">CASE SELECT · 만들고 싶은 서비스 고르기</div>
            <h3 className="section-title">도메인이 다르면 백엔드 아키텍처의 뼈대부터 달라집니다</h3>
          </div>
        </div>

        <div className="bp-domain-grid">
          {domains.map((domain) => {
            const active = domain.id === selectedDomainId;
            return (
              <button
                key={domain.id}
                type="button"
                className={`bp-domain-card ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => handleSelectDomain(domain)}
              >
                <div className="bp-domain-top">
                  <span className="bp-domain-icon">
                    <DomainIcon id={domain.id} />
                  </span>
                  <span className="bp-domain-badge">{domain.badge}</span>
                </div>
                <div className="bp-domain-title">{domain.title}</div>
                <p className="bp-domain-quote">{domain.userRequestQuote}</p>
                <div className="bp-domain-meta">최우선: {domain.topPriority}</div>
              </button>
            );
          })}
        </div>
      </section>

      {loading || !evaluation ? (
        <section className="section-card">
          <p className="section-desc">실전 아키텍처 설계도를 불러오는 중입니다...</p>
        </section>
      ) : (
        <>
          {/* STEP 1: Kid Metaphor & Essence */}
          <section className="section-card">
            <div className="section-head">
              <div>
                <div className="section-step">STEP 1 · 초등학생 1분 비유로 잡는 핵심 본질</div>
                <h3 className="section-title">
                  {evaluation.domain.title} = &ldquo;{evaluation.domain.kidMetaphorTitle}&rdquo;
                </h3>
              </div>
              <span className="pill live" style={{ whiteSpace: 'nowrap' }}>
                {evaluation.domain.readWriteRatio}
              </span>
            </div>

            <div className="bp-metaphor-box">
              <p className="bp-metaphor-quote">{evaluation.domain.userRequestQuote}</p>
              <p className="bp-metaphor-text">{evaluation.domain.kidMetaphorDetail}</p>
              <div className="bp-essence-row">
                <span>
                  <strong>핵심 성격:</strong> {evaluation.domain.oneLineEssence}
                </span>
              </div>
            </div>
          </section>

          {/* STEP 2: Interactive Requirement Toggles -> Morphing SVG */}
          <section className="section-card">
            <div className="section-head">
              <div>
                <div className="section-step">
                  STEP 2 · 요구사항 토글 → 아키텍처가 실시간으로 변하는 설계 스튜디오
                </div>
                <h3 className="section-title">
                  요구사항을 켜고 꺼보세요 — 왜 그 기술이 필요한지 눈으로 바로 보입니다
                </h3>
                <p className="section-desc">
                  실제 백엔드 규칙 엔진(<code>POST /api/blueprints/evaluate</code>)이 선택한
                  요구사항을 분석해 필요한 컴포넌트·화살표·트레이드오프를 실시간 계산합니다.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" className="btn" onClick={handlePresetMvp}>
                  🌱 MVP 최소 (0개)
                </button>
                <button type="button" className="btn primary" onClick={handlePresetFullScale}>
                  🔥 풀 스케일 (전체)
                </button>
              </div>
            </div>

            {/* 4 Requirement Toggle Cards */}
            <div className="bp-req-grid">
              {activeDomainSummary?.requirements.map((req) => {
                const checked = enabledReqs.includes(req.id);
                return (
                  <button
                    key={req.id}
                    type="button"
                    className={`bp-req-card ${checked ? 'checked' : ''}`}
                    aria-pressed={checked}
                    onClick={() => handleToggleReq(req.id)}
                  >
                    <div className="bp-req-top">
                      <span className={`bp-check-pill ${checked ? 'on' : ''}`}>
                        {checked ? 'ON · 적용됨' : 'OFF · 미적용'}
                      </span>
                      <span className="bp-req-tag">{req.shortTag}</span>
                    </div>
                    <div className="bp-req-title">{req.label}</div>
                    <p className="bp-req-quote">{req.userPromptQuote}</p>
                  </button>
                );
              })}
            </div>

            {/* Morphing SVG Blueprint */}
            <BlueprintTopologySvg
              nodes={evaluation.nodes}
              edges={evaluation.edges}
              complexityLabel={evaluation.complexityLabel}
              activeNodeCount={evaluation.activeNodeCount}
              totalNodeCount={evaluation.totalNodeCount}
              selectedNodeId={selectedNode?.id ?? null}
              onSelectNode={(id) => setSelectedNodeId(id)}
            />

            {/* Selected Node Inspector */}
            {selectedNode && (
              <div className="bp-node-inspector">
                <div>
                  <div className="bp-node-inspector-eyebrow">
                    선택한 컴포넌트 · {selectedNode.active ? '✅ 현재 설계에 포함됨' : '⏸️ 현재 요구사항에선 생략됨 (오버엔지니어링 방지)'}
                  </div>
                  <div className="bp-node-inspector-title">
                    {selectedNode.title} <span className="bp-node-sub">({selectedNode.subtitle})</span>
                  </div>
                  <p className="bp-node-inspector-desc">
                    <strong>초등학생 비유:</strong> {selectedNode.metaphor}
                    {!selectedNode.active && selectedNode.triggeredBy.length > 0 && (
                      <> — 위에서 관련 요구사항을 켜면 이 컴포넌트가 아키텍처에 추가됩니다.</>
                    )}
                  </p>
                </div>
                {selectedNode.relatedStageId !== undefined && (
                  <button
                    type="button"
                    className="btn primary"
                    style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                    onClick={() => onSelectStage(selectedNode.relatedStageId!)}
                  >
                    Stage {selectedNode.relatedStageId} 실습 보기 <ArrowRight size={14} />
                  </button>
                )}
              </div>
            )}

            {/* Complexity Tier & Why Design Changed */}
            <div
              className={`status-banner ${
                evaluation.complexityTier === 'mvp-single'
                  ? 'ok'
                  : evaluation.complexityTier === 'growth-hardened'
                    ? 'info'
                    : 'warn'
              }`}
              style={{ marginTop: '14px', marginBottom: '14px' }}
            >
              <span>
                <strong>{evaluation.complexityLabel}:</strong> {evaluation.complexitySummary}
              </span>
              <span>
                활성 {evaluation.activeNodeCount}/{evaluation.totalNodeCount}
              </span>
            </div>

            {evaluation.decisions.length === 0 ? (
              <div className="bp-mvp-callout">
                <CheckCircle2 size={18} color="#059669" />
                <div>
                  <strong>MVP 황금률: &ldquo;아직 일어나지 않은 트래픽 때문에 미리 복잡하게 만들지 마세요!&rdquo;</strong>
                  <p>
                    지금처럼 요구사항이 단순할 땐 <code>클라이언트 → API 서버 → DB</code> 3개
                    박스로 출시하는 것이 가장 빠르고 유지보수하기 좋습니다. 위 토글을 하나씩 켜면
                    실제 문제가 생길 때 어떤 설계가 왜 추가되는지 확인할 수 있습니다.
                  </p>
                </div>
              </div>
            ) : (
              <div className="bp-decision-list">
                {evaluation.decisions.map((decision) => (
                  <div key={decision.requirementId} className="bp-decision-card">
                    <div className="bp-decision-head">
                      <strong>+ {decision.requirementLabel}</strong>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => onSelectStage(decision.relatedStageId)}
                      >
                        Stage {decision.relatedStageId} 실습 <ArrowRight size={12} />
                      </button>
                    </div>
                    <p className="bp-decision-why">
                      <strong>설계가 바뀐 이유:</strong> {decision.whyItChangesDesign}
                    </p>
                    <div className="bp-chip-row">
                      {decision.addedComponents.map((comp) => (
                        <span key={comp} className="bp-added-chip">
                          + {comp}
                        </span>
                      ))}
                    </div>
                    <p className="bp-tradeoff">
                      <strong>⚖️ 트레이드오프(새로 감수할 비용):</strong> {decision.tradeOff}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* STEP 3: Watch-Out Traps vs Must-Handle Defenses */}
          <section className="section-card">
            <div className="section-head">
              <div>
                <div className="section-step">
                  STEP 3 · 절대 조심해야 할 치명적 함정 &amp; 반드시 처리해야 할 방어책
                </div>
                <h3 className="section-title">
                  이 서비스에서 초보자가 제일 많이 터뜨리는 사고 4가지와 해결법
                </h3>
                <p className="section-desc">
                  각 카드의 오른쪽 버튼을 누르면 실제 서버·SQLite에서 그 장애를 직접 재현하고
                  고치는 실습 단계로 바로 이동합니다.
                </p>
              </div>
            </div>

            <div className="bp-risk-list">
              {evaluation.risks.map((risk) => (
                <div
                  key={risk.id}
                  className={`bp-risk-card ${risk.amplified ? 'amplified' : ''}`}
                >
                  <div className="bp-risk-col trap">
                    <div className="bp-risk-badge-row">
                      <span className="bp-severity-badge">
                        <AlertTriangle size={12} />{' '}
                        {risk.severity === 'critical' ? '치명적 사고 (CRITICAL)' : '주요 함정 (HIGH)'}
                      </span>
                      {risk.amplified && (
                        <span className="bp-amplified-badge">🔥 현재 요구사항에서 즉시 발생</span>
                      )}
                    </div>
                    <h4>{risk.trapTitle}</h4>
                    <p>{risk.whatGoesWrong}</p>
                  </div>

                  <div className="bp-risk-col defense">
                    <div className="bp-risk-badge-row">
                      <span className="bp-defense-badge">
                        <ShieldCheck size={12} /> 반드시 처리할 것 (MUST HANDLE)
                      </span>
                    </div>
                    <h4>{risk.mustHandleTitle}</h4>
                    <p>{risk.mustHandleDetail}</p>
                    <div style={{ marginTop: '10px' }}>
                      <button
                        type="button"
                        className="btn sm primary"
                        onClick={() => onSelectStage(risk.relatedStageId)}
                      >
                        {risk.relatedStageLabel} <ArrowRight size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* STEP 4: Core DB Schema Preview */}
          <section className="section-card">
            <div className="section-head">
              <div>
                <div className="section-step">STEP 4 · 핵심 데이터 모델 &amp; DB 테이블 설계</div>
                <h3 className="section-title">
                  &ldquo;그래서 DB 테이블은 어떻게 나누나요?&rdquo; — 실무 기준 핵심 스키마
                </h3>
              </div>
              <span className="pill live">
                <Database size={11} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                {evaluation.domain.schemas.length} Core Stores
              </span>
            </div>

            <div className="bp-schema-grid">
              {evaluation.domain.schemas.map((schema) => (
                <div key={schema.tableName} className="bp-schema-card">
                  <div className="bp-schema-name">{schema.tableName}</div>
                  <div className="bp-schema-purpose">{schema.purpose}</div>
                  <ul className="bp-schema-cols">
                    {schema.columns.map((col) => (
                      <li key={col}>
                        <code>{col}</code>
                      </li>
                    ))}
                  </ul>
                  <div className="bp-schema-note">
                    <strong>💡 왜 이렇게 설계했나?</strong> {schema.keyDesignNote}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* STEP 5: Traffic Scalability Roadmap */}
          <section className="section-card">
            <div className="section-head">
              <div>
                <div className="section-step">STEP 5 · 트래픽 규모별 확장성 로드맵</div>
                <h3 className="section-title">
                  동네 가게 → 성장기 → 대형 서비스, 언제 무엇을 붙이고 무엇을 참아야 할까?
                </h3>
              </div>
              <span className="pill live">
                <TrendingUp size={11} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                3-Stage Evolution
              </span>
            </div>

            <div className="bp-scale-grid">
              {evaluation.domain.scalePhases.map((phase) => (
                <div key={phase.phase} className="bp-scale-card">
                  <div className="bp-scale-top">
                    <span className="bp-scale-phase">
                      <Layers size={13} /> {phase.phase}
                    </span>
                    <span className="bp-scale-traffic">{phase.trafficLabel}</span>
                  </div>
                  <div className="bp-scale-arch">{phase.architectureSummary}</div>
                  <div className="bp-scale-box ok">
                    <strong>✅ 지금 반드시 할 것</strong>
                    <p>{phase.doNow}</p>
                  </div>
                  <div className="bp-scale-box warn">
                    <strong>🚫 오버엔지니어링 주의</strong>
                    <p>{phase.doNotOverEngineer}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
