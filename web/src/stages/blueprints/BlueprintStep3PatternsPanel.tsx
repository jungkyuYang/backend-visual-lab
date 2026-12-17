import type { ReactNode } from 'react';
import { ArrowRight, Blocks } from 'lucide-react';

import {
  ArchitectureDecisionSvg,
  type ArchitectureStyleId,
} from '../../components/visuals/ArchitectureDecisionSvg';
import type { BlueprintEvaluation } from './blueprint-types';

interface BlueprintStep3PatternsPanelProps {
  evaluation: BlueprintEvaluation;
  selectedStyleId: ArchitectureStyleId | null;
  onSelectStyle: (id: ArchitectureStyleId) => void;
  onSelectStage: (stageId: number) => void;
  footer: ReactNode;
}

export function BlueprintStep3PatternsPanel({
  evaluation,
  selectedStyleId,
  onSelectStyle,
  onSelectStage,
  footer,
}: BlueprintStep3PatternsPanelProps) {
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
            유행 따라 고르지 않고, <strong>팀 규모·외부 연동·트래픽 격리</strong> 기준으로 딱 맞는
            아키텍처와 4가지 필수 패턴을 고릅니다.
          </p>
        </div>
      </div>

      <ArchitectureDecisionSvg
        domainTitle={evaluation.domain.title}
        recommendedStyleId={ap.recommendedStyleId}
        styles={ap.styleComparisons}
        selectedStyleId={inspectedId}
        onSelectStyle={onSelectStyle}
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

      {footer}
    </section>
  );
}
