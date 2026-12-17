import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Compass,
  CreditCard,
  Gamepad2,
  LayoutList,
  MessageSquare,
  ShoppingBag,
  Sparkles,
  Ticket,
} from 'lucide-react';

import type { ArchitectureStyleId } from '../../components/visuals/ArchitectureDecisionSvg';
import { BlueprintTopologySvg } from '../../components/visuals/BlueprintTopologySvg';
import { BlueprintStep3PatternsPanel } from './BlueprintStep3PatternsPanel';
import { BlueprintStep4DatabasePanel } from './BlueprintStep4DatabasePanel';
import { BlueprintStep5RisksPanel } from './BlueprintStep5RisksPanel';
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
      setError('백엔드 Blueprint 평가 서버에 연결하지 못했습니다.');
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
        setError('백엔드 Blueprint 목록 API에 연결하지 못했습니다.');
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

  const handleCopySql = (id: string, sql: string) => {
    void (async () => {
      try {
        await navigator.clipboard.writeText(sql);
        setCopiedSqlId(id);
        window.setTimeout(() => setCopiedSqlId((prev) => (prev === id ? null : prev)), 1800);
      } catch {
        // Clipboard unavailable in non-HTTPS contexts
      }
    })();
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
                  <div className="section-step">
                    STEP 1 / 6 · 먼저 무엇을 만들지 고르고 성격을 파악합니다
                  </div>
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
                    처음엔 <strong>🌱 MVP 최소(3개 박스)</strong>로 시작하고, 실제 요구사항이 생길
                    때만 캐시·락·큐를 붙입니다. 버튼을 눌러 차이를 비교해보세요!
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
                      MVP 황금률: &ldquo;아직 일어나지 않은 트래픽 때문에 미리 복잡하게 만들지
                      마세요!&rdquo;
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
          {showStep(3) && (
            <BlueprintStep3PatternsPanel
              evaluation={evaluation}
              selectedStyleId={selectedStyleId}
              onSelectStyle={setSelectedStyleId}
              onSelectStage={onSelectStage}
              footer={renderStepFooter(3)}
            />
          )}

          {/* STEP 4 */}
          {showStep(4) && (
            <BlueprintStep4DatabasePanel
              evaluation={evaluation}
              copiedSqlId={copiedSqlId}
              onCopySql={handleCopySql}
              footer={renderStepFooter(4)}
            />
          )}

          {/* STEP 5 */}
          {showStep(5) && (
            <BlueprintStep5RisksPanel
              evaluation={evaluation}
              onSelectStage={onSelectStage}
              footer={renderStepFooter(5)}
            />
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
