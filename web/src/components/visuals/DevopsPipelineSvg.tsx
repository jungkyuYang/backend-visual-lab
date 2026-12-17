import { useState } from 'react';

export interface DevopsStageItem {
  stage: string;
  toolExample: string;
  whatItChecks: string;
  failureAction: string;
}

interface DevopsPipelineSvgProps {
  stages: DevopsStageItem[];
  domainTitle: string;
}

export function DevopsPipelineSvg({ stages, domainTitle }: DevopsPipelineSvgProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const count = Math.max(1, stages.length);
  const boxW = count >= 5 ? 148 : 182;
  const gap = count >= 5 ? 18 : 24;
  const totalW = count * boxW + (count - 1) * gap;
  const startX = (840 - totalW) / 2;

  const activeStage = stages[Math.min(selectedIdx, stages.length - 1)];

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>🚀 {domainTitle} — 무중단 CI/CD &amp; 자동 롤백 파이프라인 (단계 클릭 시 상세 확인)</span>
        <span style={{ color: 'var(--brand)', whiteSpace: 'nowrap' }}>
          실패 감지 시 배포 중단 · 이전 정상본 자동 복구
        </span>
      </div>

      <svg
        viewBox="0 0 840 176"
        className="visual-model-svg"
        role="img"
        aria-label={`${domainTitle} DevOps CI/CD 배포 파이프라인 다이어그램`}
      >
        <defs>
          <marker id="ops-arrow-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
          <marker id="ops-arrow-err" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626" />
          </marker>
        </defs>

        {/* Forward connecting arrows */}
        {stages.map((st, idx) => {
          if (idx === stages.length - 1) return null;
          const x1 = startX + idx * (boxW + gap) + boxW;
          const x2 = x1 + gap - 4;
          return (
            <line
              key={`arrow-${st.stage}`}
              x1={x1}
              y1="62"
              x2={x2}
              y2="62"
              stroke="#10b981"
              strokeWidth="2.4"
              className="svg-flow-pipe"
              markerEnd="url(#ops-arrow-ok)"
            />
          );
        })}

        {/* Rollback safety arc at bottom */}
        <path
          d={`M ${startX + totalW - boxW / 2} 102 Q 420 162 ${startX + boxW / 2} 102`}
          fill="none"
          stroke="#dc2626"
          strokeWidth="1.8"
          strokeDasharray="6 4"
          markerEnd="url(#ops-arrow-err)"
        />
        <rect x="290" y="132" width="260" height="22" rx="11" fill="#fef2f2" stroke="#fca5a5" />
        <text x="420" y="146.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#b91c1c">
          ↩️ 에러율 급증·헬스체크 실패 시 이전 버전 즉시 자동 롤백
        </text>

        {/* Pipeline Stage Cards */}
        {stages.map((st, idx) => {
          const x = startX + idx * (boxW + gap);
          const isSelected = idx === selectedIdx;
          const isLast = idx === stages.length - 1;
          return (
            <g
              key={st.stage}
              transform={`translate(${x}, 22)`}
              onClick={() => setSelectedIdx(idx)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x="0"
                y="0"
                width={boxW}
                height="78"
                rx="11"
                fill={isLast ? '#ecfdf5' : isSelected ? '#eff6ff' : '#ffffff'}
                stroke={isSelected ? '#2563eb' : isLast ? '#10b981' : '#cbd5e1'}
                strokeWidth={isSelected ? 2.4 : 1.5}
              />
              <rect
                x="8"
                y="8"
                width={boxW - 16}
                height="18"
                rx="6"
                fill={isLast ? '#059669' : '#0f172a'}
              />
              <text x={boxW / 2} y="20" textAnchor="middle" fontSize="8.8" fontWeight="800" fill="#ffffff">
                {st.stage}
              </text>
              <text x={boxW / 2} y="45" textAnchor="middle" fontSize="9.6" fontWeight="800" fill="#1e3a8a">
                {st.toolExample}
              </text>
              <text x={boxW / 2} y="64" textAnchor="middle" fontSize="8.2" fontWeight="600" fill="#64748b">
                클릭해 검증 항목 확인
              </text>
            </g>
          );
        })}
      </svg>

      {activeStage && (
        <div className="bp-ops-stage-detail">
          <div>
            <strong>{activeStage.stage} ({activeStage.toolExample}) 검증 항목:</strong>{' '}
            {activeStage.whatItChecks}
          </div>
          <span className="bp-ops-fail-pill">실패 시: {activeStage.failureAction}</span>
        </div>
      )}
    </div>
  );
}
