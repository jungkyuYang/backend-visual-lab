import { useState, type ReactNode } from 'react';
import { Activity, Brain, Cpu, Layers, Rocket, Server, TrendingUp } from 'lucide-react';

import { DevopsPipelineSvg } from '../../components/visuals/DevopsPipelineSvg';
import { ScaleUpOutModelSvg } from '../../components/visuals/ScaleUpOutModelSvg';
import type { BlueprintEvaluation, ViewMode } from './blueprint-types';

interface BlueprintStep6PanelProps {
  evaluation: BlueprintEvaluation;
  viewMode: ViewMode;
  footer: ReactNode;
}

export function BlueprintStep6Panel({
  evaluation,
  viewMode,
  footer,
}: BlueprintStep6PanelProps) {
  const [subTab, setSubTab] = useState<'stack-scale' | 'devops' | 'quiz'>('stack-scale');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  const quizList = evaluation.engineering.quiz;
  const answeredCount = quizList.filter((q) => quizAnswers[q.id] !== undefined).length;
  const correctCount = quizList.filter((q) => quizAnswers[q.id] === q.correctIndex).length;

  return (
    <section id="blueprint-step-6" className="section-card">
      <div className="section-head">
        <div>
          <div className="section-step">
            STEP 6 / 6 · 기술 스택 선정, 서버 확장(Scale-Up/Out), 맨땅 DevOps, 실전 퀴즈
          </div>
          <h3 className="section-title">
            {evaluation.domain.title} — 무슨 기술로 키우고, 운영환경 0에서 어떻게 띄울까요?
          </h3>
          <p className="section-desc">
            마지막 단계입니다! <strong>① 스택 &amp; Scale-Up/Out</strong>,{' '}
            <strong>② 맨땅 DevOps</strong>, <strong>③ 30초 실전 퀴즈</strong>로 마무리하세요.
          </p>
        </div>

        <div className="bp-mode-toggle" role="tablist" aria-label="6단계 세부 주제">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'stack-scale'}
            className={`bp-mode-btn ${subTab === 'stack-scale' ? 'active' : ''}`}
            onClick={() => setSubTab('stack-scale')}
          >
            <Cpu size={13} /> ① 스택 &amp; Scale
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'devops'}
            className={`bp-mode-btn ${subTab === 'devops' ? 'active' : ''}`}
            onClick={() => setSubTab('devops')}
          >
            <Rocket size={13} /> ② 맨땅 DevOps
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'quiz'}
            className={`bp-mode-btn ${subTab === 'quiz' ? 'active' : ''}`}
            onClick={() => setSubTab('quiz')}
          >
            <Brain size={13} /> ③ 30초 실전 퀴즈
          </button>
        </div>
      </div>

      {(viewMode === 'all' || subTab === 'stack-scale') && (
        <div style={{ marginBottom: viewMode === 'all' ? '28px' : '0' }}>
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
            <strong>🎯 {evaluation.domain.title} DB·서버 확장 순서:</strong>{' '}
            {evaluation.engineering.scalingPlaybook.domainScaleStrategy}
            <ol className="bp-order-list">
              {evaluation.engineering.scalingPlaybook.dbScalingOrder.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>

          <h4 className="bp-subhead" style={{ marginTop: '22px' }}>
            <Activity size={15} /> 병목 증상별 처방전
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

      {(viewMode === 'all' || subTab === 'devops') && (
        <div>
          <h4 className="bp-subhead">
            <Rocket size={15} /> 운영 환경이 아예 없는 맨땅(Zero-Infra)에서 프로덕션 구축하기
          </h4>
          <div className="bp-metaphor-box" style={{ marginBottom: '16px' }}>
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
                <div
                  className="bp-stack-alt"
                  style={{ fontFamily: 'var(--mono)', fontSize: '11.5px' }}
                >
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

      {(viewMode === 'all' || subTab === 'quiz') && (
        <div style={{ marginTop: viewMode === 'all' ? '26px' : '0' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              flexWrap: 'wrap',
              marginBottom: '12px',
            }}
          >
            <h4 className="bp-subhead" style={{ margin: 0 }}>
              <Brain size={15} /> 내가 아키텍트라면? — {evaluation.domain.title} 30초 실전 의사결정 퀴즈
            </h4>
            <span className="pill live">
              진행 {answeredCount}/{quizList.length} · 정답 {correctCount}/{quizList.length}
            </span>
          </div>

          <div className="bp-quiz-list">
            {quizList.map((q, qIdx) => {
              const chosen = quizAnswers[q.id];
              const isAnswered = chosen !== undefined;
              const isRight = chosen === q.correctIndex;

              return (
                <div key={q.id} className="bp-quiz-card">
                  <div className="bp-quiz-q">
                    <span className="bp-now-badge" style={{ marginRight: '8px' }}>
                      Q{qIdx + 1}
                    </span>
                    {q.scenario}
                  </div>

                  <div className="bp-quiz-options">
                    {q.options.map((opt, oIdx) => {
                      const selected = chosen === oIdx;
                      let stateClass = '';
                      if (isAnswered) {
                        if (oIdx === q.correctIndex) stateClass = 'correct';
                        else if (selected) stateClass = 'wrong';
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          className={`bp-quiz-opt ${selected ? 'selected' : ''} ${stateClass}`}
                          onClick={() =>
                            setQuizAnswers((prev) => ({ ...prev, [q.id]: oIdx }))
                          }
                        >
                          <span className="bp-quiz-opt-num">{oIdx + 1}</span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {isAnswered && (
                    <div className={`bp-quiz-feedback ${isRight ? 'ok' : 'warn'}`}>
                      <strong>
                        {isRight
                          ? '✅ 정답입니다! 시니어 설계 감각을 정확히 잡으셨어요.'
                          : '💡 아깝습니다! 실무에선 아래 이유로 정답을 선택합니다.'}
                      </strong>
                      <p>{q.explanation}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {footer}
    </section>
  );
}
