import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Blocks,
  Building2,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  CreditCard,
  Database,
  Gamepad2,
  LayoutList,
  MessageSquare,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Terminal,
  Ticket,
} from 'lucide-react';

import {
  ArchitectureDecisionSvg,
  type ArchitectureStyleId,
} from '../../components/visuals/ArchitectureDecisionSvg';
import { BlueprintTopologySvg } from '../../components/visuals/BlueprintTopologySvg';
import { ErdModelSvg } from '../../components/visuals/ErdModelSvg';
import { BlueprintStep6Panel } from './BlueprintStep6Panel';
import {
  GUIDE_STEPS,
  shortDomainName,
  type BlueprintEvaluation,
  type DomainId,
  type DomainSummary,
  type GuideStep,
  type ViewMode,
} from './blueprint-types';

interface BlueprintStudioViewProps {
  onSelectStage: (stageId: number) => void;
}

function DomainIcon({ id, size = 16 }: { id: DomainId; size?: number }) {
  switch (id) {
    case 'ecommerce':
      return <ShoppingBag size={size} />;
    case 'payment':
      return <CreditCard size={size} />;
    case 'minigame':
      return <Gamepad2 size={size} />;
    case 'toss-scale':
      return <Building2 size={size} />;
    case 'chat-sns':
      return <MessageSquare size={size} />;
    case 'booking':
      return <Ticket size={size} />;
  }
}

export function BlueprintStudioView({ onSelectStage }: BlueprintStudioViewProps) {
  const [domains, setDomains] = useState<DomainSummary[]>([]);
  const [selectedDomainId, setSelectedDomainId] = useState<DomainId>('ecommerce');
  const [enabledReqs, setEnabledReqs] = useState<string[]>(['pg_payment']);
  const [evaluation, setEvaluation] = useState<BlueprintEvaluation | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedStyleId, setSelectedStyleId] = useState<ArchitectureStyleId | null>(null);
  const [currentStep, setCurrentStep] = useState<GuideStep>(1);
  const [visitedSteps, setVisitedSteps] = useState<Set<GuideStep>>(() => new Set([1]));
  const [viewMode, setViewMode] = useState<ViewMode>('guided');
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

  const goToStep = (step: GuideStep) => {
    setCurrentStep(step);
    setVisitedSteps((prev) => {
      const next = new Set(prev);
      next.add(step);
      return next;
    });
    if (viewMode === 'guided') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const el = document.getElementById(`blueprint-step-${step}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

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
      // Clipboard unavailable in non-HTTPS contexts
    }
  };

  const selectedNode =
    evaluation?.nodes.find((n) => n.id === selectedNodeId) ??
    evaluation?.nodes.find((n) => n.active && n.zone === 'app') ??
    evaluation?.nodes[0] ??
    null;

  const currentStepMeta = GUIDE_STEPS[currentStep - 1] ?? GUIDE_STEPS[0]!;
  const showStep = (step: GuideStep) => viewMode === 'all' || currentStep === step;

  const renderStepFooter = (step: GuideStep) => {
    if (viewMode === 'all') return null;
    const prevMeta = step > 1 ? GUIDE_STEPS[step - 2] : null;
    const nextMeta = step < 6 ? GUIDE_STEPS[step] : null;

    return (
      <div className="bp-step-footer">
        {prevMeta ? (
          <button type="button" className="btn" onClick={() => goToStep(prevMeta.step)}>
            <ArrowLeft size={14} /> {prevMeta.step}단계: {prevMeta.shortTitle}
          </button>
        ) : (
          <span className="bp-step-hint">💡 1번부터 6번까지 차례로 눌러 따라오세요</span>
        )}

        {nextMeta ? (
          <button type="button" className="btn primary" onClick={() => goToStep(nextMeta.step)}>
            다음 ({nextMeta.step}/6): {nextMeta.shortTitle} — {nextMeta.question}{' '}
            <ArrowRight size={14} />
          </button>
        ) : (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={() => goToStep(1)}>
              다른 서비스 설계해보기
            </button>
            <button type="button" className="btn primary" onClick={() => onSelectStage(0)}>
              🎉 설계 끝! 이제 Stage 0 실제 서버·DB 실습 시작 <ArrowRight size={14} />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <header className="stage-hero" style={{ marginBottom: '16px' }}>
        <span className="stage-eyebrow">
          <Sparkles size={13} /> 처음 보는 분을 위한 6단계 백엔드 설계 가이드
        </span>
        <h2>백엔드, 뭐부터 어떤 순서로 설계해야 할까요?</h2>
        <p>
          &ldquo;나 쇼핑몰/결제/게임 만들어줘!&rdquo;라고 했을 때 실무 백엔드 개발자가 밟는{' '}
          <strong>딱 6단계 순서</strong>입니다. 아래 <strong>1번부터 6번까지 순서대로</strong>{' '}
          따라오시면 서비스 구조·패턴·DB·SQL·방어·배포까지 한 번에 연결됩니다.
        </p>
      </header>

      {error && (
        <div className="status-banner err" style={{ marginBottom: '16px' }}>
          <span>{error}</span>
          <span>OFFLINE</span>
        </div>
      )}

      {/* 6-Step Guided Progress Bar + Service Quick Switcher */}
      <div className="bp-stepper-shell">
        <div className="bp-stepper-top">
          <div className="bp-service-pills" role="group" aria-label="현재 설계 중인 서비스 선택">
            <span className="bp-service-label">현재 설계 서비스:</span>
            {domains.map((domain) => {
              const active = domain.id === selectedDomainId;
              return (
                <button
                  key={domain.id}
                  type="button"
                  className={`bp-service-pill ${active ? 'active' : ''}`}
                  aria-pressed={active}
                  onClick={() => handleSelectDomain(domain)}
                >
                  <DomainIcon id={domain.id} size={13} />
                  <span>{shortDomainName(domain.id)}</span>
                </button>
              );
            })}
          </div>

          <div className="bp-mode-toggle" role="group" aria-label="보기 방식 선택">
            <button
              type="button"
              className={`bp-mode-btn ${viewMode === 'guided' ? 'active' : ''}`}
              aria-pressed={viewMode === 'guided'}
              onClick={() => setViewMode('guided')}
            >
              <Compass size={13} /> 1단계씩 따라가기
            </button>
            <button
              type="button"
              className={`bp-mode-btn ${viewMode === 'all' ? 'active' : ''}`}
              aria-pressed={viewMode === 'all'}
              onClick={() => setViewMode('all')}
            >
              <LayoutList size={13} /> 6단계 전체 보기
            </button>
          </div>
        </div>

        <ol className="bp-stepper-list" aria-label="백엔드 설계 6단계 순서">
          {GUIDE_STEPS.map((item) => {
            const isCurrent = viewMode === 'guided' && currentStep === item.step;
            const isDone = visitedSteps.has(item.step) && !isCurrent;
            return (
              <li key={item.step} className="bp-stepper-item">
                <button
                  type="button"
                  className={`bp-stepper-btn ${isCurrent ? 'current' : ''} ${isDone ? 'done' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => goToStep(item.step)}
                >
                  <span className="bp-stepper-num">
                    {isDone ? <Check size={12} /> : item.step}
                  </span>
                  <span className="bp-stepper-text">
                    <span className="bp-stepper-title">{item.shortTitle}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        {viewMode === 'guided' && (
          <div className="bp-now-banner">
            <span className="bp-now-badge">STEP {currentStep} / 6</span>
            <strong>{currentStepMeta.question}</strong>
            <span className="bp-now-hint">{currentStepMeta.actionHint}</span>
          </div>
        )}
      </div>

      {loading || !evaluation ? (
        <section className="section-card">
          <p className="section-desc">실전 아키텍처 설계도를 불러오는 중입니다...</p>
        </section>
      ) : (
        <>
          {/* STEP 1 */}
          {showStep(1) && (
            <section id="blueprint-step-1" className="section-card">
              <div className="section-head">
                <div>
                  <div className="section-step">STEP 1 / 6 · 먼저 무엇을 만들지 고르고 성격을 파악합니다</div>
                  <h3 className="section-title">
                    도메인 6가지 중 하나를 고르세요 — 성격이 다르면 설계도 완전히 달라집니다
                  </h3>
                </div>
                <span className="pill live" style={{ whiteSpace: 'nowrap' }}>
                  {evaluation.domain.readWriteRatio}
                </span>
              </div>

              <div className="bp-domain-grid" style={{ marginBottom: '18px' }}>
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
                          <DomainIcon id={domain.id} size={18} />
                        </span>
                        <span className="bp-domain-badge">{domain.badge}</span>
                      </div>
                      <div className="bp-domain-title">{domain.title}</div>
                      <p className="bp-domain-quote">{domain.userRequestQuote}</p>
                      <div className="bp-domain-meta">최우선 목표: {domain.topPriority}</div>
                    </button>
                  );
                })}
              </div>

              <div className="bp-metaphor-box">
                <p className="bp-metaphor-quote">
                  🧒 초등학생 1분 비유: {evaluation.domain.title} = &ldquo;
                  {evaluation.domain.kidMetaphorTitle}&rdquo;
                </p>
                <p className="bp-metaphor-text">{evaluation.domain.kidMetaphorDetail}</p>
                <div className="bp-essence-row">
                  <span>
                    <strong>🎯 이 서비스의 핵심 본질:</strong> {evaluation.domain.oneLineEssence}
                  </span>
                </div>
              </div>

              {renderStepFooter(1)}
            </section>
          )}

          {/* STEP 2 */}
          {showStep(2) && (
            <section id="blueprint-step-2" className="section-card">
              <div className="section-head">
                <div>
                  <div className="section-step">
                    STEP 2 / 6 · 요구사항을 정하면 아키텍처 블록이 결정됩니다
                  </div>
                  <h3 className="section-title">
                    {evaluation.domain.title} — 요구사항을 켜고 끄며 설계도 변화를 직접 보세요
                  </h3>
                  <p className="section-desc">
                    처음엔 <strong>🌱 MVP 최소(3개 박스)</strong>로 시작하고, 실제 요구사항이
                    생길 때만 캐시·락·큐를 붙입니다. 버튼을 눌러 차이를 비교해보세요!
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

              <BlueprintTopologySvg
                nodes={evaluation.nodes}
                edges={evaluation.edges}
                complexityLabel={evaluation.complexityLabel}
                activeNodeCount={evaluation.activeNodeCount}
                totalNodeCount={evaluation.totalNodeCount}
                selectedNodeId={selectedNode?.id ?? null}
                onSelectNode={(id) => setSelectedNodeId(id)}
              />

              {selectedNode && (
                <div className="bp-node-inspector">
                  <div>
                    <div className="bp-node-inspector-eyebrow">
                      클릭한 블록 설명 ·{' '}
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
                      요구사항이 단순할 땐 <code>클라이언트 → API 서버 → DB</code> 3개 박스로
                      출시하는 게 정답입니다. 위 요구사항 카드를 하나씩 눌러보며 아키텍처가 어떻게
                      확장되는지 확인하세요.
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
                        <strong>⚖️ 트레이드오프(새로 생기는 비용):</strong> {decision.tradeOff}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {renderStepFooter(2)}
            </section>
          )}

          {/* STEP 3 */}
          {showStep(3) && (() => {
            const ap = evaluation.engineering.architectureAndPatterns;
            const inspectedId = selectedStyleId ?? ap.recommendedStyleId;
            const inspectedStyle =
              ap.styleComparisons.find((s) => s.id === inspectedId) ?? ap.styleComparisons[0];

            return (
              <section id="blueprint-step-3" className="section-card">
                <div className="section-head">
                  <div>
                    <div className="section-step">
                      STEP 3 / 6 · 코드를 담을 큰 틀(아키텍처)과 디자인 패턴을 선정합니다
                    </div>
                    <h3 className="section-title">
                      {evaluation.domain.title} — 어떤 아키텍처와 패턴을 써야 안 망할까요?
                    </h3>
                    <p className="section-desc">
                      유행 따라 고르지 않고, <strong>팀 규모·외부 연동·트래픽 격리</strong>{' '}
                      기준으로 딱 맞는 아키텍처와 4가지 필수 패턴을 고릅니다.
                    </p>
                  </div>
                </div>

                <ArchitectureDecisionSvg
                  domainTitle={evaluation.domain.title}
                  recommendedStyleId={ap.recommendedStyleId}
                  styles={ap.styleComparisons}
                  selectedStyleId={inspectedId}
                  onSelectStyle={(id) => setSelectedStyleId(id)}
                />

                <div className="bp-metaphor-box" style={{ marginTop: '14px' }}>
                  <p className="bp-metaphor-quote">
                    ⭐ 왜 {evaluation.domain.title}에는 이 아키텍처를 추천할까?
                  </p>
                  <p className="bp-metaphor-text">{ap.recommendedReason}</p>
                  <div className="bp-essence-row">
                    <span>
                      <strong>🔄 다음 단계로 전환하는 시점:</strong> {ap.nextMigrationTrigger}
                    </span>
                  </div>
                </div>

                {inspectedStyle && (
                  <div className="bp-style-inspector">
                    <div className="bp-style-inspector-head">
                      <div>
                        <span className="bp-added-chip" style={{ marginRight: '8px' }}>
                          {inspectedStyle.id === ap.recommendedStyleId
                            ? '⭐ 현재 도메인 추천'
                            : '비교 중인 스타일'}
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
                  <Blocks size={15} /> {evaluation.domain.title} 필수 디자인 패턴 4종 (언제 쓰고 언제 참을까?)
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
                        <strong>✅ 정확한 도입 기준</strong>
                        <p>{pat.whenToUse}</p>
                      </div>
                      <div className="bp-pattern-block blue">
                        <strong>⚡ Before → After (왜 더 좋은가?)</strong>
                        <p>{pat.beforeAfter}</p>
                      </div>
                      <div className="bp-pattern-block warn">
                        <strong>🚫 쓰면 안 되는 과설계 경고</strong>
                        <p>{pat.avoidWhen}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {renderStepFooter(3)}
              </section>
            );
          })()}

          {/* STEP 4 */}
          {showStep(4) && (
            <section id="blueprint-step-4" className="section-card">
              <div className="section-head">
                <div>
                  <div className="section-step">
                    STEP 4 / 6 · 데이터를 담을 DB 테이블(ERD)과 핵심 SQL을 설계합니다
                  </div>
                  <h3 className="section-title">
                    {evaluation.domain.title} — 테이블은 어떻게 나누고 SQL은 어떻게 짤까요?
                  </h3>
                  <p className="section-desc">
                    DB 설계가 잘못되면 나중에 서버 코드를 아무리 고쳐도 버그가 계속 터집니다.
                    ERD 관계도와 실무 핵심 SQL 3가지를 먼저 눈으로 익히세요.
                  </p>
                </div>
              </div>

              <ErdModelSvg
                tables={evaluation.engineering.erdTables}
                relations={evaluation.engineering.erdRelations}
                domainTitle={evaluation.domain.title}
              />

              <h4 className="bp-subhead" style={{ marginTop: '18px' }}>
                <Database size={15} /> 핵심 테이블 설계 이유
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

              {renderStepFooter(4)}
            </section>
          )}

          {/* STEP 5 */}
          {showStep(5) && (
            <section id="blueprint-step-5" className="section-card">
              <div className="section-head">
                <div>
                  <div className="section-step">
                    STEP 5 / 6 · 출시 전 반드시 막아야 할 치명적 사고를 점검합니다
                  </div>
                  <h3 className="section-title">
                    {evaluation.domain.title} — 초보자가 꼭 터뜨리는 사고 4가지와 해결법
                  </h3>
                  <p className="section-desc">
                    오른쪽 파란 버튼을 누르면 실제 로컬 서버·SQLite에서 그 장애를 직접 터뜨려보고
                    고치는 실습으로 즉시 이동합니다.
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

              {renderStepFooter(5)}
            </section>
          )}

          {/* STEP 6 */}
          {showStep(6) && (
            <BlueprintStep6Panel
              evaluation={evaluation}
              viewMode={viewMode}
              footer={renderStepFooter(6)}
            />
          )}
        </>
      )}
    </div>
  );
}
