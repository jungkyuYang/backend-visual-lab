import type { ReactNode } from 'react';
import { AlertTriangle, ArrowRight, ShieldCheck } from 'lucide-react';

import type { BlueprintEvaluation } from './blueprint-types';

interface BlueprintStep5RisksPanelProps {
  evaluation: BlueprintEvaluation;
  onSelectStage: (stageId: number) => void;
  footer: ReactNode;
}

export function BlueprintStep5RisksPanel({
  evaluation,
  onSelectStage,
  footer,
}: BlueprintStep5RisksPanelProps) {
  return (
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
            오른쪽 파란 버튼을 누르면 실제 로컬 서버·SQLite에서 그 장애를 직접 터뜨려보고 고치는
            실습으로 즉시 이동합니다.
          </p>
        </div>
      </div>

      <div className="bp-risk-list">
        {evaluation.risks.map((risk) => (
          <div key={risk.id} className={`bp-risk-card ${risk.amplified ? 'amplified' : ''}`}>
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

      {footer}
    </section>
  );
}
