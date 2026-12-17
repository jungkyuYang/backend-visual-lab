export type ArchitectureStyleId = 'layered' | 'modular-monolith' | 'hexagonal' | 'event-msa';

export interface ArchitectureStyleItem {
  id: ArchitectureStyleId;
  name: string;
  metaphor: string;
  teamAndScale: string;
  bestWhen: string;
  avoidWhen: string;
  pros: string;
  cons: string;
}

interface ArchitectureDecisionSvgProps {
  domainTitle: string;
  recommendedStyleId: ArchitectureStyleId;
  styles: ArchitectureStyleItem[];
  selectedStyleId: ArchitectureStyleId;
  onSelectStyle: (id: ArchitectureStyleId) => void;
}

const STYLE_VISUALS: Record<
  ArchitectureStyleId,
  { shortTitle: string; sub: string; complexity: number; isolation: number; x: number }
> = {
  layered: {
    shortTitle: '1. Layered',
    sub: '3~4계층 모놀리스',
    complexity: 1,
    isolation: 1,
    x: 24,
  },
  'modular-monolith': {
    shortTitle: '2. Modular Monolith',
    sub: '도메인 벽 격리 (단일 배포)',
    complexity: 2,
    isolation: 2,
    x: 230,
  },
  hexagonal: {
    shortTitle: '3. Hexagonal · Clean',
    sub: '포트·어댑터 (외부 교체)',
    complexity: 3,
    isolation: 3,
    x: 436,
  },
  'event-msa': {
    shortTitle: '4. Event-Driven MSA',
    sub: '물리 분리 · Kafka 격벽',
    complexity: 4,
    isolation: 4,
    x: 642,
  },
};

export function ArchitectureDecisionSvg({
  domainTitle,
  recommendedStyleId,
  styles,
  selectedStyleId,
  onSelectStyle,
}: ArchitectureDecisionSvgProps) {
  const recommendedName = styles.find((s) => s.id === recommendedStyleId)?.name ?? recommendedStyleId;

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>🏛️ 아키텍처 스타일 선정 스펙트럼 (클릭해서 장단점·도입 기준 비교)</span>
        <span style={{ color: 'var(--brand)', whiteSpace: 'nowrap' }}>
          {domainTitle} 추천: {recommendedName}
        </span>
      </div>

      <svg
        viewBox="0 0 848 206"
        className="visual-model-svg"
        role="img"
        aria-label={`${domainTitle} 아키텍처 스타일 선정 기준 비교 모델`}
      >
        <defs>
          <marker id="arch-arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" />
          </marker>
        </defs>

        {/* Top Progression Axis */}
        <line x1="36" y1="22" x2="812" y2="22" stroke="#cbd5e1" strokeWidth="2" markerEnd="url(#arch-arrow-blue)" />
        <text x="36" y="14" fontSize="9.2" fontWeight="800" fill="#059669">
          ⚡ 빠른 출시 · 단순 운영 (초기 MVP)
        </text>
        <text x="812" y="14" textAnchor="end" fontSize="9.2" fontWeight="800" fill="#7c3aed">
          🛡️ 극한 장애 격리 · 대규모 팀 독립 배포 (높은 운영비)
        </text>

        {/* Connecting Arrows between stages */}
        {[208, 414, 620].map((ax) => (
          <line
            key={ax}
            x1={ax}
            y1="106"
            x2={ax + 18}
            y2="106"
            stroke="#94a3b8"
            strokeWidth="2"
            markerEnd="url(#arch-arrow-blue)"
          />
        ))}

        {/* 4 Architecture Style Cards */}
        {styles.map((item) => {
          const meta = STYLE_VISUALS[item.id];
          const isRecommended = item.id === recommendedStyleId;
          const isSelected = item.id === selectedStyleId;

          return (
            <g
              key={item.id}
              transform={`translate(${meta.x}, 38)`}
              onClick={() => onSelectStyle(item.id)}
              style={{ cursor: 'pointer' }}
            >
              {isSelected && (
                <rect
                  x="-4"
                  y="-4"
                  width="190"
                  height="152"
                  rx="15"
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="2.4"
                />
              )}
              <rect
                x="0"
                y="0"
                width="182"
                height="144"
                rx="12"
                fill={isRecommended ? '#eff6ff' : '#ffffff'}
                stroke={isRecommended ? '#2563eb' : '#cbd5e1'}
                strokeWidth={isRecommended ? 2.2 : 1.5}
              />

              {/* Top status pill */}
              <rect
                x="10"
                y="10"
                width={isRecommended ? 116 : 92}
                height="18"
                rx="9"
                fill={isRecommended ? '#2563eb' : '#f1f5f9'}
              />
              <text
                x={isRecommended ? 68 : 56}
                y="22"
                textAnchor="middle"
                fontSize="8.8"
                fontWeight="800"
                fill={isRecommended ? '#ffffff' : '#64748b'}
              >
                {isRecommended ? '⭐ 이 도메인 추천' : '클릭해 기준 비교'}
              </text>

              <text x="12" y="48" fontSize="12" fontWeight="800" fill={isRecommended ? '#1e3a8a' : '#0f172a'}>
                {meta.shortTitle}
              </text>
              <text x="12" y="65" fontSize="9.3" fontWeight="700" fill="#475569">
                {meta.sub}
              </text>

              {/* Complexity & Isolation meter bars */}
              <text x="12" y="88" fontSize="8.5" fontWeight="700" fill="#64748b">
                구현·운영 복잡도
              </text>
              {[1, 2, 3, 4].map((lvl) => (
                <rect
                  key={`c-${lvl}`}
                  x={12 + (lvl - 1) * 39}
                  y="93"
                  width="34"
                  height="7"
                  rx="3.5"
                  fill={lvl <= meta.complexity ? '#f59e0b' : '#e2e8f0'}
                />
              ))}

              <text x="12" y="117" fontSize="8.5" fontWeight="700" fill="#64748b">
                변경 내성 · 장애 격리
              </text>
              {[1, 2, 3, 4].map((lvl) => (
                <rect
                  key={`i-${lvl}`}
                  x={12 + (lvl - 1) * 39}
                  y="122"
                  width="34"
                  height="7"
                  rx="3.5"
                  fill={lvl <= meta.isolation ? '#10b981' : '#e2e8f0'}
                />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
