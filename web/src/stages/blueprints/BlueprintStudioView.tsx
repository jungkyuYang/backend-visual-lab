import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Blocks,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  CreditCard,
  Database,
  Gamepad2,
  Layers,
  Rocket,
  Server,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Terminal,
  TrendingUp,
} from 'lucide-react';

import {
  ArchitectureDecisionSvg,
  type ArchitectureStyleId,
  type ArchitectureStyleItem,
} from '../../components/visuals/ArchitectureDecisionSvg';
import {
  BlueprintTopologySvg,
  type BlueprintEdgeItem,
  type BlueprintNodeItem,
} from '../../components/visuals/BlueprintTopologySvg';
import { DevopsPipelineSvg, type DevopsStageItem } from '../../components/visuals/DevopsPipelineSvg';
import {
  ErdModelSvg,
  type ErdRelationItem,
  type ErdTableItem,
} from '../../components/visuals/ErdModelSvg';
import { ScaleUpOutModelSvg } from '../../components/visuals/ScaleUpOutModelSvg';

type DomainId = 'ecommerce' | 'payment' | 'minigame' | 'toss-scale';
type WorkbenchTab = 'risks' | 'patterns' | 'db-sql' | 'stack-scale' | 'devops';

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

interface SqlQueryExample {
  id: string;
  kind: 'DDL' | 'TX' | 'QUERY' | 'OPS';
  title: string;
  purpose: string;
  sql: string;
  kidExplanation: string;
  antiPatternWarning: string;
}

interface TechStackChoice {
  category: string;
  recommended: string;
  alternatives: string;
  selectionCriteria: string;
  avoidMistake: string;
}

interface BottleneckRecipe {
  symptom: string;
  wrongReaction: string;
  rightPrescription: string;
  strategy: 'Scale-Up' | 'Scale-Out' | 'DB/Cache' | 'Async/Isolate';
}

interface DesignPatternItem {
  id: string;
  name: string;
  category: '객체/코드 패턴' | '데이터/동시성 패턴' | '분산/복원력 패턴';
  metaphor: string;
  whenToUse: string;
  beforeAfter: string;
  avoidWhen: string;
  relatedStageId?: number;
}

interface DomainEngineeringPack {
  erdTables: ErdTableItem[];
  erdRelations: ErdRelationItem[];
  sqlExamples: SqlQueryExample[];
  techStack: TechStackChoice[];
  scalingPlaybook: {
    scaleUpSummary: string;
    scaleOutSummary: string;
    domainScaleStrategy: string;
    dbScalingOrder: string[];
    bottleneckRecipes: BottleneckRecipe[];
  };
  devopsPlaybook: {
    zeroInfraHeadline: string;
    zeroInfraSteps: Array<{
      level: string;
      title: string;
      stack: string;
      why: string;
    }>;
    cicdPipeline: DevopsStageItem[];
    environmentStrategy: string;
    zeroDowntimeDbRule: string;
    monitoringMetrics: Array<{
      metric: string;
      threshold: string;
      whyItMatters: string;
    }>;
    backupAndRollback: string;
    domainSpecialRule: string;
  };
  architectureAndPatterns: {
    recommendedStyleId: ArchitectureStyleId;
    recommendedReason: string;
    nextMigrationTrigger: string;
    styleComparisons: ArchitectureStyleItem[];
    designPatterns: DesignPatternItem[];
  };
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
  engineering: DomainEngineeringPack;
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
  const [selectedStyleId, setSelectedStyleId] = useState<ArchitectureStyleId | null>(null);
  const [activeWorkbench, setActiveWorkbench] = useState<WorkbenchTab>('patterns');
  const [copiedSqlId, setCopiedSqlId] = useState<string | null>(null);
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
    setSelectedStyleId(null);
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

  const handleCopySql = async (id: string, sql: string) => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopiedSqlId(id);
      window.setTimeout(() => setCopiedSqlId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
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
          <Sparkles size={13} /> REAL-WORLD SYSTEM DESIGN · 요구사항 → 아키텍처·패턴 → DB/SQL → 스택·확장 → DevOps
        </span>
        <h2>&ldquo;나 쇼핑몰 / 결제 / 게임 / 토스급 서비스 만들고 싶어!&rdquo;</h2>
        <p>
          실무 백엔드 설계는 코드보다 <strong>요구사항 정의 → 아키텍처·디자인 패턴 선정 → DB/SQL → 스택·Scale-Up/Out → 맨땅 DevOps 운영 구축</strong>까지
          명확한 기준으로 이어집니다. 아래 4가지 실전 사례에서 요구사항을 켜고 끄며 설계 전체를 직접 탐험해보세요.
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
            <h3 className="section-title">도메인이 다르면 아키텍처·DB·스택·DevOps까지 전부 달라집니다</h3>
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
                    선택한 컴포넌트 ·{' '}
                    {selectedNode.active
                      ? '✅ 현재 설계에 포함됨'
                      : '⏸️ 현재 요구사항에선 생략됨 (오버엔지니어링 방지)'}
                  </div>
                  <div className="bp-node-inspector-title">
                    {selectedNode.title}{' '}
                    <span className="bp-node-sub">({selectedNode.subtitle})</span>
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
                  <strong>
                    MVP 황금률: &ldquo;아직 일어나지 않은 트래픽 때문에 미리 복잡하게 만들지 마세요!&rdquo;
                  </strong>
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

          {/* STEP 3: 4-Tab Full-Spectrum Engineering Workbench */}
          <section className="section-card">
            <div className="section-head">
              <div>
                <div className="section-step">
                  STEP 3 · 실전 풀스펙 설계 워크벤치 (아키텍처·패턴 · 함정 · DB/SQL · 스택/확장 · DevOps)
                </div>
                <h3 className="section-title">
                  {evaluation.domain.title} — 실제 설계·패턴 선정부터 맨땅 배포까지 필요한 모든 기준서
                </h3>
                <p className="section-desc">
                  아래 5개 탭을 눌러 <strong>아키텍처·디자인 패턴 선정 기준</strong>,{' '}
                  <strong>치명적 함정 방어</strong>, <strong>ERD &amp; 실전 SQL</strong>,{' '}
                  <strong>스택·Scale-Up/Out</strong>, <strong>맨땅 DevOps 구축</strong>까지 한 번에 확인하세요.
                </p>
              </div>
            </div>

            <div className="bp-workbench-tabs" role="tablist" aria-label="실전 설계 워크벤치 탭">
              <button
                type="button"
                role="tab"
                aria-selected={activeWorkbench === 'patterns'}
                className={`bp-wb-tab ${activeWorkbench === 'patterns' ? 'active' : ''}`}
                onClick={() => setActiveWorkbench('patterns')}
              >
                <Blocks size={15} />
                <span>아키텍처 · 패턴 기준</span>
                <span className="bp-wb-pill">4+4</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeWorkbench === 'risks'}
                className={`bp-wb-tab ${activeWorkbench === 'risks' ? 'active' : ''}`}
                onClick={() => setActiveWorkbench('risks')}
              >
                <ShieldCheck size={15} />
                <span>함정 &amp; 방어책</span>
                <span className="bp-wb-pill">{evaluation.risks.length} Traps</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeWorkbench === 'db-sql'}
                className={`bp-wb-tab ${activeWorkbench === 'db-sql' ? 'active' : ''}`}
                onClick={() => setActiveWorkbench('db-sql')}
              >
                <Database size={15} />
                <span>DB 설계(ERD) &amp; SQL</span>
                <span className="bp-wb-pill">{evaluation.engineering.sqlExamples.length} SQL</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeWorkbench === 'stack-scale'}
                className={`bp-wb-tab ${activeWorkbench === 'stack-scale' ? 'active' : ''}`}
                onClick={() => setActiveWorkbench('stack-scale')}
              >
                <Cpu size={15} />
                <span>스택 &amp; Scale-Up/Out</span>
                <span className="bp-wb-pill">Scale</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeWorkbench === 'devops'}
                className={`bp-wb-tab ${activeWorkbench === 'devops' ? 'active' : ''}`}
                onClick={() => setActiveWorkbench('devops')}
              >
                <Rocket size={15} />
                <span>DevOps &amp; 맨땅 운영</span>
                <span className="bp-wb-pill">Ops</span>
              </button>
            </div>

            {/* TAB 0: Architecture Style & Design Pattern Selection Criteria */}
            {activeWorkbench === 'patterns' && (() => {
              const ap = evaluation.engineering.architectureAndPatterns;
              const inspectedId = selectedStyleId ?? ap.recommendedStyleId;
              const inspectedStyle =
                ap.styleComparisons.find((s) => s.id === inspectedId) ?? ap.styleComparisons[0];

              return (
                <div className="bp-wb-panel">
                  <ArchitectureDecisionSvg
                    domainTitle={evaluation.domain.title}
                    recommendedStyleId={ap.recommendedStyleId}
                    styles={ap.styleComparisons}
                    selectedStyleId={inspectedId}
                    onSelectStyle={(id) => setSelectedStyleId(id)}
                  />

                  <div className="bp-metaphor-box" style={{ marginTop: '14px' }}>
                    <p className="bp-metaphor-quote">
                      ⭐ 왜 {evaluation.domain.title}에는 이 아키텍처를 고를까?
                    </p>
                    <p className="bp-metaphor-text">{ap.recommendedReason}</p>
                    <div className="bp-essence-row">
                      <span>
                        <strong>🔄 다음 아키텍처로 전환하는 시점(Migration Trigger):</strong>{' '}
                        {ap.nextMigrationTrigger}
                      </span>
                    </div>
                  </div>

                  {inspectedStyle && (
                    <div className="bp-style-inspector">
                      <div className="bp-style-inspector-head">
                        <div>
                          <span className="bp-added-chip" style={{ marginRight: '8px' }}>
                            {inspectedStyle.id === ap.recommendedStyleId ? '⭐ 현재 도메인 추천' : '비교 중인 스타일'}
                          </span>
                          <strong>{inspectedStyle.name}</strong>
                          <span className="bp-node-sub"> · {inspectedStyle.teamAndScale}</span>
                        </div>
                        <span className="bp-req-tag">비유: {inspectedStyle.metaphor}</span>
                      </div>

                      <div className="bp-sql-notes" style={{ marginTop: '10px' }}>
                        <div className="bp-sql-note ok">
                          <strong>✅ 언제 고르는 게 정답인가?</strong>
                          <p style={{ margin: '4px 0 0' }}>{inspectedStyle.bestWhen}</p>
                          <p style={{ margin: '6px 0 0' }}>
                            <strong>장점:</strong> {inspectedStyle.pros}
                          </p>
                        </div>
                        <div className="bp-sql-note warn">
                          <strong>🚫 언제 쓰면 독이 되는가?</strong>
                          <p style={{ margin: '4px 0 0' }}>{inspectedStyle.avoidWhen}</p>
                          <p style={{ margin: '6px 0 0' }}>
                            <strong>단점/비용:</strong> {inspectedStyle.cons}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  <h4 className="bp-subhead" style={{ marginTop: '22px' }}>
                    <Blocks size={15} /> {evaluation.domain.title} 핵심 디자인 패턴 선정 기준 (&ldquo;언제 쓰고, 언제 참아야 할까?&rdquo;)
                  </h4>

                  <div className="bp-pattern-grid">
                    {ap.designPatterns.map((pat) => (
                      <div key={pat.id} className="bp-pattern-card">
                        <div className="bp-decision-head">
                          <div>
                            <span className="bp-pattern-cat">{pat.category}</span>
                            <div className="bp-pattern-title">{pat.name}</div>
                          </div>
                          {pat.relatedStageId !== undefined && (
                            <button
                              type="button"
                              className="btn sm"
                              onClick={() => onSelectStage(pat.relatedStageId!)}
                            >
                              Stage {pat.relatedStageId} 실습 <ArrowRight size={12} />
                            </button>
                          )}
                        </div>

                        <div className="bp-pattern-metaphor">🧒 비유: {pat.metaphor}</div>

                        <div className="bp-pattern-block ok">
                          <strong>✅ 정확한 도입 기준 (When to Use)</strong>
                          <p>{pat.whenToUse}</p>
                        </div>

                        <div className="bp-pattern-block blue">
                          <strong>⚡ 왜 일반 코드보다 좋은가? (Before → After)</strong>
                          <p>{pat.beforeAfter}</p>
                        </div>

                        <div className="bp-pattern-block warn">
                          <strong>🚫 쓰면 안 되는 과설계 경고 (Avoid When)</strong>
                          <p>{pat.avoidWhen}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* TAB 1: Traps & Defenses */}
            {activeWorkbench === 'risks' && (
              <div className="bp-wb-panel">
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
                            {risk.severity === 'critical'
                              ? '치명적 사고 (CRITICAL)'
                              : '주요 함정 (HIGH)'}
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
              </div>
            )}

            {/* TAB 2: DB ERD & Real SQL */}
            {activeWorkbench === 'db-sql' && (
              <div className="bp-wb-panel">
                <ErdModelSvg
                  tables={evaluation.engineering.erdTables}
                  relations={evaluation.engineering.erdRelations}
                  domainTitle={evaluation.domain.title}
                />

                <h4 className="bp-subhead" style={{ marginTop: '18px' }}>
                  <Database size={15} /> 핵심 테이블 설계 이유 (왜 이렇게 나눴는가?)
                </h4>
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
                        <strong>💡 설계 포인트:</strong> {schema.keyDesignNote}
                      </div>
                    </div>
                  ))}
                </div>

                <h4 className="bp-subhead" style={{ marginTop: '22px' }}>
                  <Terminal size={15} /> 실무에서 바로 쓰는 핵심 DDL · 트랜잭션 · 감사 SQL
                </h4>
                <div className="bp-sql-list">
                  {evaluation.engineering.sqlExamples.map((item) => (
                    <div key={item.id} className="bp-sql-card">
                      <div className="bp-sql-head">
                        <div>
                          <span className={`bp-sql-kind ${item.kind.toLowerCase()}`}>{item.kind}</span>
                          <strong>{item.title}</strong>
                          <p className="bp-sql-purpose">{item.purpose}</p>
                        </div>
                        <button
                          type="button"
                          className="btn sm"
                          style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                          onClick={() => void handleCopySql(item.id, item.sql)}
                        >
                          {copiedSqlId === item.id ? (
                            <>
                              <Check size={12} /> 복사됨
                            </>
                          ) : (
                            <>
                              <Copy size={12} /> SQL 복사
                            </>
                          )}
                        </button>
                      </div>

                      <pre className="bp-sql-code">
                        <code>{item.sql}</code>
                      </pre>

                      <div className="bp-sql-notes">
                        <div className="bp-sql-note ok">
                          <strong>🧒 초등학생 비유 해설:</strong> {item.kidExplanation}
                        </div>
                        <div className="bp-sql-note warn">
                          <strong>🚨 절대 금지 안티패턴:</strong> {item.antiPatternWarning}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: Tech Stack Criteria & Scale-Up vs Scale-Out */}
            {activeWorkbench === 'stack-scale' && (
              <div className="bp-wb-panel">
                <h4 className="bp-subhead">
                  <Cpu size={15} /> 기술 스택 선정 기준 (&ldquo;유행이 아니라 데이터·팀·트래픽 성격으로 고른다&rdquo;)
                </h4>
                <div className="bp-stack-grid">
                  {evaluation.engineering.techStack.map((item) => (
                    <div key={item.category} className="bp-stack-card">
                      <div className="bp-stack-cat">{item.category}</div>
                      <div className="bp-stack-rec">{item.recommended}</div>
                      <div className="bp-stack-alt">대안: {item.alternatives}</div>
                      <p className="bp-stack-why">
                        <strong>선정 기준:</strong> {item.selectionCriteria}
                      </p>
                      <div className="bp-scale-box warn">
                        <strong>🚫 피해야 할 실수</strong>
                        <p>{item.avoidMistake}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <h4 className="bp-subhead" style={{ marginTop: '22px' }}>
                  <TrendingUp size={15} /> Scale-Up (수직 확장) vs Scale-Out (수평 확장) 판단 모델
                </h4>
                <ScaleUpOutModelSvg domainTitle={evaluation.domain.title} />

                <div className="bp-scale-compare-grid">
                  <div className="bp-info-card blue">
                    <strong>⬆️ Scale-Up (사양 올리기) — 언제 쓰나?</strong>
                    <p>{evaluation.engineering.scalingPlaybook.scaleUpSummary}</p>
                  </div>
                  <div className="bp-info-card green">
                    <strong>➡️ Scale-Out (서버 늘리기) — 언제 쓰나?</strong>
                    <p>{evaluation.engineering.scalingPlaybook.scaleOutSummary}</p>
                  </div>
                </div>

                <div className="bp-metaphor-box" style={{ marginTop: '12px' }}>
                  <strong>🎯 {evaluation.domain.title} 핵심 확장 전략:</strong>{' '}
                  {evaluation.engineering.scalingPlaybook.domainScaleStrategy}
                  <ol className="bp-order-list">
                    {evaluation.engineering.scalingPlaybook.dbScalingOrder.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>

                <h4 className="bp-subhead" style={{ marginTop: '22px' }}>
                  <Activity size={15} /> 병목 증상별 처방전 (&ldquo;어디가 아픈지 보고 약을 써야 합니다&rdquo;)
                </h4>
                <div className="bp-recipe-list">
                  {evaluation.engineering.scalingPlaybook.bottleneckRecipes.map((rec) => (
                    <div key={rec.symptom} className="bp-recipe-card">
                      <div className="bp-recipe-top">
                        <strong>🚨 증상: {rec.symptom}</strong>
                        <span className="bp-added-chip">{rec.strategy}</span>
                      </div>
                      <p className="bp-recipe-wrong">
                        <strong>❌ 초보자 오답:</strong> {rec.wrongReaction}
                      </p>
                      <p className="bp-recipe-right">
                        <strong>✅ 시니어 처방:</strong> {rec.rightPrescription}
                      </p>
                    </div>
                  ))}
                </div>

                <h4 className="bp-subhead" style={{ marginTop: '22px' }}>
                  <Layers size={15} /> 트래픽 성장 단계별 3-Phase 진화 로드맵
                </h4>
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
              </div>
            )}

            {/* TAB 4: DevOps & Zero-Infra Operations Playbook */}
            {activeWorkbench === 'devops' && (
              <div className="bp-wb-panel">
                <div className="bp-metaphor-box" style={{ marginBottom: '16px' }}>
                  <p className="bp-metaphor-quote">
                    🏗️ 운영 환경이 아예 없는 맨땅(Zero-Infra)이라면 어떻게 시작할까?
                  </p>
                  <p className="bp-metaphor-text" style={{ marginBottom: 0 }}>
                    {evaluation.engineering.devopsPlaybook.zeroInfraHeadline}
                  </p>
                </div>

                <div className="bp-scale-grid" style={{ marginBottom: '18px' }}>
                  {evaluation.engineering.devopsPlaybook.zeroInfraSteps.map((step) => (
                    <div key={step.level} className="bp-scale-card">
                      <span className="bp-scale-phase">
                        <Server size={13} /> {step.level}
                      </span>
                      <div className="bp-scale-arch">{step.title}</div>
                      <div className="bp-stack-alt" style={{ fontFamily: 'var(--mono)', fontSize: '11.5px' }}>
                        {step.stack}
                      </div>
                      <p className="bp-schema-note" style={{ margin: 0 }}>
                        {step.why}
                      </p>
                    </div>
                  ))}
                </div>

                <DevopsPipelineSvg
                  stages={evaluation.engineering.devopsPlaybook.cicdPipeline}
                  domainTitle={evaluation.domain.title}
                />

                <div className="bp-ops-rules-grid">
                  <div className="bp-info-card blue">
                    <strong>🔐 환경 분리 &amp; 비밀키 관리 (Local / Staging / Prod)</strong>
                    <p>{evaluation.engineering.devopsPlaybook.environmentStrategy}</p>
                  </div>
                  <div className="bp-info-card green">
                    <strong>🔄 무중단 DB 마이그레이션 규칙 (Zero-Downtime DDL)</strong>
                    <p>{evaluation.engineering.devopsPlaybook.zeroDowntimeDbRule}</p>
                  </div>
                  <div className="bp-info-card purple">
                    <strong>💾 백업 &amp; 복구 · 롤백 전략 (DR / PITR)</strong>
                    <p>{evaluation.engineering.devopsPlaybook.backupAndRollback}</p>
                  </div>
                  <div className="bp-info-card amber">
                    <strong>⭐ {evaluation.domain.title} 특수 DevOps 절대 원칙</strong>
                    <p>{evaluation.engineering.devopsPlaybook.domainSpecialRule}</p>
                  </div>
                </div>

                <h4 className="bp-subhead" style={{ marginTop: '20px' }}>
                  <Activity size={15} /> 운영 중 반드시 걸어둬야 할 모니터링 &amp; 알람 3대 지표
                </h4>
                <div className="bp-scale-grid">
                  {evaluation.engineering.devopsPlaybook.monitoringMetrics.map((m) => (
                    <div key={m.metric} className="bp-scale-card">
                      <div className="bp-domain-title" style={{ fontSize: '13.5px' }}>
                        {m.metric}
                      </div>
                      <span className="bp-severity-badge" style={{ width: 'fit-content' }}>
                        경보 기준: {m.threshold}
                      </span>
                      <p className="bp-schema-note" style={{ margin: 0 }}>
                        {m.whyItMatters}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
