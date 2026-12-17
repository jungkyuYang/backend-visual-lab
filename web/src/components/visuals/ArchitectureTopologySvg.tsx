export interface TopologyNodeMeta {
  id: string;
  order: number;
  title: string;
  shortRole: string;
  stageLabel: string;
  x: number;
  y: number;
}

interface ArchitectureTopologySvgProps {
  activeIndex: number;
  maxStepIdx: number;
  stopType: 'ok' | 'error' | 'replay';
  isPlaying: boolean;
  selectedNodeId: string;
  onSelectNode: (id: string) => void;
}

const NODE_COORDS: TopologyNodeMeta[] = [
  { id: 'client', order: 1, title: 'Browser', shortRole: 'HTTP 요청', stageLabel: 'Stage 0', x: 76, y: 120 },
  { id: 'ratelimit', order: 2, title: 'Rate Limit', shortRole: '429 방어', stageLabel: 'Stage 6', x: 244, y: 120 },
  { id: 'cors', order: 3, title: 'CORS·Loop', shortRole: '출처·논블록', stageLabel: 'Stage 1', x: 406, y: 120 },
  { id: 'auth', order: 4, title: 'JWT Auth', shortRole: '401 검증', stageLabel: 'Stage 2', x: 568, y: 120 },
  { id: 'layers', order: 5, title: '4-Layer·DI', shortRole: 'Ctrl→Svc', stageLabel: 'Stage 7', x: 730, y: 120 },
  { id: 'idempotency', order: 6, title: 'Idempotency', shortRole: '중복 차단', stageLabel: 'Stage 5', x: 730, y: 290 },
  { id: 'cache', order: 7, title: 'Cache·SF', shortRole: 'DB 보호', stageLabel: 'Stage 6', x: 568, y: 290 },
  { id: 'tx', order: 8, title: 'Tx · Lock', shortRole: 'ACID 락', stageLabel: 'Stage 4', x: 406, y: 290 },
  { id: 'db', order: 9, title: 'Index · DB', shortRole: 'B-Tree·영구', stageLabel: 'Stage 3', x: 244, y: 290 },
  { id: 'pubsub', order: 10, title: 'Pub/Sub·201', shortRole: '멀티노드', stageLabel: 'Stage 6', x: 76, y: 290 },
];

function nodeFill(state: 'passed' | 'current' | 'blocked' | 'replayed' | 'skipped') {
  switch (state) {
    case 'passed':
      return { bg: '#ecfdf5', border: '#10b981', badge: '#059669', text: '#064e3b' };
    case 'current':
      return { bg: '#eff6ff', border: '#2563eb', badge: '#2563eb', text: '#1e3a8a' };
    case 'blocked':
      return { bg: '#fef2f2', border: '#dc2626', badge: '#dc2626', text: '#7f1d1d' };
    case 'replayed':
      return { bg: '#fffbeb', border: '#d97706', badge: '#d97706', text: '#78350f' };
    case 'skipped':
      return { bg: '#f8fafc', border: '#cbd5e1', badge: '#94a3b8', text: '#64748b' };
  }
}

export function ArchitectureTopologySvg({
  activeIndex,
  maxStepIdx,
  stopType,
  isPlaying,
  selectedNodeId,
  onSelectNode,
}: ArchitectureTopologySvgProps) {
  const getState = (idx: number): 'passed' | 'current' | 'blocked' | 'replayed' | 'skipped' => {
    if (idx > maxStepIdx || idx > activeIndex) return 'skipped';
    if (idx === maxStepIdx && activeIndex >= maxStepIdx) {
      if (stopType === 'error') return 'blocked';
      if (stopType === 'replay') return 'replayed';
    }
    if (idx === activeIndex && isPlaying) return 'current';
    return 'passed';
  };

  const packetNode = NODE_COORDS[Math.min(activeIndex, maxStepIdx)] ?? NODE_COORDS[0]!;
  const packetColor =
    activeIndex >= maxStepIdx && stopType === 'error'
      ? '#dc2626'
      : activeIndex >= maxStepIdx && stopType === 'replay'
        ? '#d97706'
        : '#2563eb';

  const edges: Array<{ from: TopologyNodeMeta; to: TopologyNodeMeta; idx: number }> = [];
  for (let i = 0; i < NODE_COORDS.length - 1; i++) {
    const from = NODE_COORDS[i];
    const to = NODE_COORDS[i + 1];
    if (from && to) edges.push({ from, to, idx: i });
  }

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>🗺️ 실시간 패킷 흐름 토폴로지 (노드를 클릭하면 아래에 상세 비유가 표시됩니다)</span>
        <span style={{ color: 'var(--brand)' }}>
          활성 패킷 위치: #{packetNode.order} {packetNode.title}
        </span>
      </div>

      <svg
        viewBox="0 0 840 392"
        className="visual-model-svg"
        role="img"
        aria-label="전체 백엔드 10단계 시스템 아키텍처 패킷 흐름도"
      >
        <defs>
          <marker id="arrow-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
          <marker id="arrow-dim" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#cbd5e1" />
          </marker>
          <marker id="arrow-warn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
          </marker>
          <marker id="arrow-err" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626" />
          </marker>
        </defs>

        {/* Architecture Zone Backgrounds */}
        <rect x="14" y="22" width="132" height="352" rx="14" fill="#ffffff" stroke="#e2e8f0" strokeDasharray="4 4" />
        <text x="80" y="44" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#64748b">
          CLIENT & OUTPUT
        </text>

        <rect x="164" y="22" width="474" height="172" rx="14" fill="#f8fafc" stroke="#dbeafe" />
        <text x="180" y="44" fontSize="10.5" fontWeight="800" fill="#2563eb">
          EDGE GATE · 입구 방어 & 인증 계층 (싼 방어가 앞에!)
        </text>

        <rect x="652" y="22" width="174" height="352" rx="14" fill="#eff6ff" stroke="#bfdbfe" />
        <text x="739" y="44" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#1d4ed8">
          APP CORE · 비즈니스
        </text>

        <rect x="164" y="206" width="474" height="168" rx="14" fill="#f0fdf4" stroke="#bbf7d0" />
        <text x="180" y="228" fontSize="10.5" fontWeight="800" fill="#047857">
          DATA & SCALE ZONE · 캐시 · 트랜잭션 락 · B-Tree DB
        </text>

        {/* Connecting Pipes */}
        {edges.map(({ from, to, idx }) => {
          const isLit = idx < activeIndex && idx < maxStepIdx;
          const sameRow = from.y === to.y;
          const x1 = sameRow ? (to.x > from.x ? from.x + 56 : from.x - 56) : from.x;
          const y1 = sameRow ? from.y : from.y + 42;
          const x2 = sameRow ? (to.x > from.x ? to.x - 62 : to.x + 62) : to.x;
          const y2 = sameRow ? to.y : to.y - 46;

          return (
            <line
              key={`${from.id}-${to.id}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={isLit ? '#10b981' : '#cbd5e1'}
              strokeWidth={isLit ? 3 : 2}
              className={isLit ? 'svg-flow-pipe' : undefined}
              markerEnd={isLit ? 'url(#arrow-ok)' : 'url(#arrow-dim)'}
            />
          );
        })}

        {/* Early Return Arc for Blocked (429/401) or Replayed (200 Idempotent) */}
        {activeIndex >= maxStepIdx && stopType === 'error' && (
          <g>
            <path
              d={`M ${packetNode.x} ${packetNode.y - 44} Q ${(packetNode.x + 76) / 2} 36 86 ${120 - 44}`}
              fill="none"
              stroke="#dc2626"
              strokeWidth="2.5"
              className="svg-flow-pipe"
              markerEnd="url(#arrow-err)"
            />
            <rect
              x={(packetNode.x + 76) / 2 - 58}
              y="52"
              width="116"
              height="20"
              rx="10"
              fill="#fef2f2"
              stroke="#fca5a5"
            />
            <text
              x={(packetNode.x + 76) / 2}
              y="66"
              textAnchor="middle"
              fontSize="10"
              fontWeight="800"
              fill="#b91c1c"
            >
              즉시 차단 · DB 미접근!
            </text>
          </g>
        )}

        {activeIndex >= maxStepIdx && stopType === 'replay' && (
          <g>
            <path
              d="M 730 334 Q 400 386 76 334"
              fill="none"
              stroke="#d97706"
              strokeWidth="2.5"
              className="svg-flow-pipe"
              markerEnd="url(#arrow-warn)"
            />
            <rect x="302" y="352" width="212" height="22" rx="11" fill="#fffbeb" stroke="#fcd34d" />
            <text x="408" y="367" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#92400e">
              ♻️ 저장된 영수증 즉시 반환 (DB 중복 쓰기 0!)
            </text>
          </g>
        )}

        {/* Nodes */}
        {NODE_COORDS.map((node, idx) => {
          const state = getState(idx);
          const colors = nodeFill(state);
          const isSelected = node.id === selectedNodeId;
          const isDbCylinder = node.id === 'db';

          return (
            <g
              key={node.id}
              transform={`translate(${node.x - 56}, ${node.y - 40})`}
              onClick={() => onSelectNode(node.id)}
              style={{ cursor: 'pointer' }}
            >
              {isSelected && (
                <rect
                  x="-4"
                  y="-4"
                  width="120"
                  height="88"
                  rx="14"
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="2.5"
                />
              )}

              {isDbCylinder ? (
                <g>
                  <path
                    d="M 8 16 L 8 66 C 8 75 104 75 104 66 L 104 16 Z"
                    fill={colors.bg}
                    stroke={colors.border}
                    strokeWidth="2"
                  />
                  <ellipse
                    cx="56"
                    cy="16"
                    rx="48"
                    ry="11"
                    fill={colors.bg}
                    stroke={colors.border}
                    strokeWidth="2"
                  />
                </g>
              ) : (
                <rect
                  x="0"
                  y="0"
                  width="112"
                  height="80"
                  rx="12"
                  fill={colors.bg}
                  stroke={colors.border}
                  strokeWidth={state === 'skipped' ? 1.5 : 2}
                  strokeDasharray={state === 'skipped' ? '4 3' : undefined}
                />
              )}

              {/* Step Number Badge */}
              <circle cx="16" cy="16" r="10" fill={colors.badge} />
              <text x="16" y="20" textAnchor="middle" fontSize="10" fontWeight="800" fill="#ffffff">
                {node.order}
              </text>

              <text x="56" y="42" textAnchor="middle" fontSize="12" fontWeight="800" fill={colors.text}>
                {node.title}
              </text>
              <text x="56" y="57" textAnchor="middle" fontSize="10" fontWeight="600" fill="#475569">
                {node.shortRole}
              </text>
              <text x="56" y="72" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#2563eb">
                {node.stageLabel}
              </text>
            </g>
          );
        })}

        {/* Moving Glowing Request Packet */}
        <g
          style={{
            transform: `translate(${packetNode.x + 42}px, ${packetNode.y - 32}px)`,
            transition: 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <circle r="11" fill={packetColor} opacity="0.26" className="svg-pulse-halo" />
          <circle r="6" fill={packetColor} stroke="#ffffff" strokeWidth="2" />
        </g>
      </svg>
    </div>
  );
}
