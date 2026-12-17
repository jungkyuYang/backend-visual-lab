export interface BlueprintNodeItem {
  id: string;
  zone: 'client' | 'edge' | 'app' | 'async' | 'data';
  title: string;
  subtitle: string;
  metaphor: string;
  alwaysOn: boolean;
  triggeredBy: string[];
  relatedStageId?: number;
  x: number;
  y: number;
  active: boolean;
  activatedByLabels: string[];
}

export interface BlueprintEdgeItem {
  id: string;
  from: string;
  to: string;
  label: string;
  alwaysOn: boolean;
  triggeredBy: string[];
  kind: 'sync' | 'async' | 'cache' | 'protect';
  active: boolean;
}

interface BlueprintTopologySvgProps {
  nodes: BlueprintNodeItem[];
  edges: BlueprintEdgeItem[];
  complexityLabel: string;
  activeNodeCount: number;
  totalNodeCount: number;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
}

const NODE_W = 132;
const NODE_H = 68;

const ZONE_LAYOUT: Record<
  BlueprintNodeItem['zone'],
  { col: number; cx: number; rectX: number; rectW: number }
> = {
  client: { col: 0, cx: 82, rectX: 8, rectW: 148 },
  edge: { col: 1, cx: 294, rectX: 220, rectW: 148 },
  app: { col: 2, cx: 506, rectX: 432, rectW: 148 },
  async: { col: 3, cx: 718, rectX: 644, rectW: 148 },
  data: { col: 4, cx: 930, rectX: 856, rectW: 148 },
};

function mapNodeCoords(node: BlueprintNodeItem) {
  const zone = ZONE_LAYOUT[node.zone];
  // Shift node vertical band slightly down (y + 22) to leave clean top/bottom arc lanes for cross-column edges
  return {
    cx: zone.cx,
    cy: node.y + 22,
    col: zone.col,
  };
}

function zonePalette(zone: BlueprintNodeItem['zone'], active: boolean) {
  if (!active) {
    return {
      bg: '#f8fafc',
      border: '#cbd5e1',
      badge: '#94a3b8',
      title: '#64748b',
      sub: '#94a3b8',
    };
  }
  switch (zone) {
    case 'client':
      return { bg: '#ffffff', border: '#475569', badge: '#334155', title: '#0f172a', sub: '#475569' };
    case 'edge':
      return { bg: '#fffbeb', border: '#d97706', badge: '#b45309', title: '#78350f', sub: '#92400e' };
    case 'app':
      return { bg: '#eff6ff', border: '#2563eb', badge: '#1d4ed8', title: '#1e3a8a', sub: '#1d4ed8' };
    case 'async':
      return { bg: '#f5f3ff', border: '#7c3aed', badge: '#6d28d9', title: '#4c1d95', sub: '#5b21b6' };
    case 'data':
      return { bg: '#ecfdf5', border: '#059669', badge: '#047857', title: '#064e3b', sub: '#065f46' };
  }
}

function edgeColor(kind: BlueprintEdgeItem['kind'], active: boolean) {
  if (!active) return '#e2e8f0';
  switch (kind) {
    case 'sync':
      return '#2563eb';
    case 'async':
      return '#7c3aed';
    case 'cache':
      return '#059669';
    case 'protect':
      return '#d97706';
  }
}

function edgeMarker(kind: BlueprintEdgeItem['kind'], active: boolean) {
  if (!active) return 'url(#bp-arrow-dim)';
  return `url(#bp-arrow-${kind})`;
}

export function BlueprintTopologySvg({
  nodes,
  edges,
  complexityLabel,
  activeNodeCount,
  totalNodeCount,
  selectedNodeId,
  onSelectNode,
}: BlueprintTopologySvgProps) {
  const positioned = new Map(
    nodes.map((n) => [n.id, { node: n, ...mapNodeCoords(n) }]),
  );

  // Track used top/bottom skip-column arc lanes so multiple cross-column edges never overlap each other
  let topArcCount = 0;
  let bottomArcCount = 0;

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>🧩 요구사항 연동 아키텍처 설계도 (노드 클릭 시 역할·비유·실습 확인)</span>
        <span style={{ color: 'var(--brand)', whiteSpace: 'nowrap' }}>
          {complexityLabel} · 활성 노드 {activeNodeCount}/{totalNodeCount}
        </span>
      </div>

      <svg
        viewBox="0 0 1012 406"
        className="visual-model-svg"
        role="img"
        aria-label="요구사항에 따라 동적으로 변형되는 실전 백엔드 아키텍처 설계도"
      >
        <defs>
          <marker id="bp-arrow-dim" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#cbd5e1" />
          </marker>
          <marker id="bp-arrow-sync" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
          </marker>
          <marker id="bp-arrow-async" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed" />
          </marker>
          <marker id="bp-arrow-cache" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
          </marker>
          <marker id="bp-arrow-protect" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
          </marker>
        </defs>

        {/* 5 Architectural Zone Columns */}
        <rect x={ZONE_LAYOUT.client.rectX} y="48" width={ZONE_LAYOUT.client.rectW} height="308" rx="12" fill="#ffffff" stroke="#e2e8f0" strokeDasharray="4 4" />
        <text x={ZONE_LAYOUT.client.cx} y="68" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#64748b">
          1. CLIENT
        </text>

        <rect x={ZONE_LAYOUT.edge.rectX} y="48" width={ZONE_LAYOUT.edge.rectW} height="308" rx="12" fill="#fffbeb" fillOpacity="0.45" stroke="#fde68a" />
        <text x={ZONE_LAYOUT.edge.cx} y="68" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#b45309">
          2. EDGE · 입구 방어
        </text>

        <rect x={ZONE_LAYOUT.app.rectX} y="48" width={ZONE_LAYOUT.app.rectW} height="308" rx="12" fill="#eff6ff" fillOpacity="0.55" stroke="#bfdbfe" />
        <text x={ZONE_LAYOUT.app.cx} y="68" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#1d4ed8">
          3. APP CORE · 로직
        </text>

        <rect x={ZONE_LAYOUT.async.rectX} y="48" width={ZONE_LAYOUT.async.rectW} height="308" rx="12" fill="#f5f3ff" fillOpacity="0.5" stroke="#ddd6fe" />
        <text x={ZONE_LAYOUT.async.cx} y="68" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#6d28d9">
          4. CACHE · QUEUE · 외부
        </text>

        <rect x={ZONE_LAYOUT.data.rectX} y="48" width={ZONE_LAYOUT.data.rectW} height="308" rx="12" fill="#ecfdf5" fillOpacity="0.55" stroke="#a7f3d0" />
        <text x={ZONE_LAYOUT.data.cx} y="68" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#047857">
          5. DATA · 저장
        </text>

        {/* Inactive edges first, then active edges on top */}
        {[...edges]
          .sort((a, b) => Number(a.active) - Number(b.active))
          .map((edge) => {
            const from = positioned.get(edge.from);
            const to = positioned.get(edge.to);
            if (!from || !to) return null;

            const colSpan = Math.abs(to.col - from.col);
            const stroke = edgeColor(edge.kind, edge.active);
            const pillW = Math.min(62, Math.max(40, edge.label.length * 6.5 + 14));

            // Route cross-column edges (skipping >= 1 column) along dedicated top/bottom lanes so they NEVER cross a node box
            if (colSpan >= 2) {
              const useTopLane = from.cy < 200 && to.cy < 200;
              let laneY: number;
              let startY: number;
              let endY: number;

              if (useTopLane) {
                laneY = 22 + (edge.active ? topArcCount++ : 0) * 18;
                startY = from.cy - NODE_H / 2;
                endY = to.cy - NODE_H / 2 - 4;
              } else {
                laneY = 384 - (edge.active ? bottomArcCount++ : 0) * 18;
                startY = from.cy + NODE_H / 2;
                endY = to.cy + NODE_H / 2 + 4;
              }

              const mx = (from.cx + to.cx) / 2;
              // Quadratic control point so curve apex passes right through (mx, laneY)
              const ctrlY = 2 * laneY - (startY + endY) / 2;
              const pathD = `M ${from.cx} ${startY} Q ${mx} ${ctrlY} ${to.cx} ${endY}`;

              return (
                <g key={edge.id} opacity={edge.active ? 1 : 0.25}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={edge.active ? 2.2 : 1.2}
                    strokeDasharray={edge.active ? undefined : '4 4'}
                    className={edge.active ? 'svg-flow-pipe' : undefined}
                    markerEnd={edgeMarker(edge.kind, edge.active)}
                  />
                  {edge.active && (
                    <g transform={`translate(${mx}, ${laneY})`}>
                      <rect
                        x={-pillW / 2}
                        y="-8"
                        width={pillW}
                        height="16"
                        rx="8"
                        fill="#ffffff"
                        stroke={stroke}
                        strokeWidth="1"
                      />
                      <text x="0" y="2.5" textAnchor="middle" fontSize="8" fontWeight="800" fill={stroke}>
                        {edge.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            }

            // Adjacent-column or same-column straight pipe (80px clear gap between columns -> zero overlap!)
            const dx = to.cx - from.cx;
            const dy = to.cy - from.cy;
            let x1 = from.cx;
            let y1 = from.cy;
            let x2 = to.cx;
            let y2 = to.cy;

            if (colSpan === 1) {
              const dir = dx >= 0 ? 1 : -1;
              x1 = from.cx + dir * (NODE_W / 2);
              x2 = to.cx - dir * (NODE_W / 2 + 4);
            } else {
              const dir = dy >= 0 ? 1 : -1;
              y1 = from.cy + dir * (NODE_H / 2);
              y2 = to.cy - dir * (NODE_H / 2 + 4);
            }

            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;

            return (
              <g key={edge.id} opacity={edge.active ? 1 : 0.3}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={stroke}
                  strokeWidth={edge.active ? 2.4 : 1.3}
                  strokeDasharray={edge.active ? undefined : '4 4'}
                  className={edge.active ? 'svg-flow-pipe' : undefined}
                  markerEnd={edgeMarker(edge.kind, edge.active)}
                />
                {edge.active && (
                  <g transform={`translate(${mx}, ${my})`}>
                    <rect
                      x={-pillW / 2}
                      y="-8"
                      width={pillW}
                      height="16"
                      rx="8"
                      fill="#ffffff"
                      stroke={stroke}
                      strokeWidth="1"
                    />
                    <text x="0" y="2.5" textAnchor="middle" fontSize="8" fontWeight="800" fill={stroke}>
                      {edge.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

        {/* Architecture Nodes */}
        {nodes.map((node) => {
          const pos = positioned.get(node.id);
          if (!pos) return null;
          const palette = zonePalette(node.zone, node.active);
          const isSelected = selectedNodeId === node.id;
          const x = pos.cx - NODE_W / 2;
          const y = pos.cy - NODE_H / 2;
          const badgeText = node.alwaysOn
            ? '기본 필수'
            : node.active
              ? `+${node.activatedByLabels[0] ?? '추가'}`
              : '꺼짐 (요구사항)';

          return (
            <g
              key={node.id}
              onClick={() => onSelectNode(node.id)}
              style={{ cursor: 'pointer' }}
              opacity={node.active ? 1 : 0.45}
            >
              {isSelected && (
                <rect
                  x={x - 4}
                  y={y - 4}
                  width={NODE_W + 8}
                  height={NODE_H + 8}
                  rx="14"
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="2.5"
                />
              )}
              <rect
                x={x}
                y={y}
                width={NODE_W}
                height={NODE_H}
                rx="11"
                fill={palette.bg}
                stroke={palette.border}
                strokeWidth={node.active ? 2 : 1.4}
                strokeDasharray={node.active ? undefined : '5 3'}
              />
              <rect
                x={x + 8}
                y={y + 6}
                width={Math.min(NODE_W - 16, Math.max(54, badgeText.length * 7.2 + 12))}
                height="15"
                rx="7.5"
                fill={palette.badge}
              />
              <text x={x + 14} y={y + 16.5} fontSize="8.2" fontWeight="800" fill="#ffffff">
                {badgeText}
              </text>

              <text
                x={pos.cx}
                y={y + 38}
                textAnchor="middle"
                fontSize="10.6"
                fontWeight="800"
                fill={palette.title}
              >
                {node.title}
              </text>
              <text
                x={pos.cx}
                y={y + 54}
                textAnchor="middle"
                fontSize="8.6"
                fontWeight="600"
                fill={palette.sub}
              >
                {node.subtitle}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          marginTop: '8px',
          fontSize: '11.5px',
          color: 'var(--ink-muted)',
        }}
      >
        <span><strong style={{ color: '#2563eb' }}>━━</strong> 동기 요청/SQL</span>
        <span><strong style={{ color: '#d97706' }}>━━</strong> 방어·락·격리</span>
        <span><strong style={{ color: '#059669' }}>━━</strong> 캐시·읽기 분산</span>
        <span><strong style={{ color: '#7c3aed' }}>━━</strong> 비동기·큐·실시간</span>
        <span><strong style={{ color: '#94a3b8' }}>┄┄</strong> 현재 요구사항에서 미적용 (오버엔지니어링 방지)</span>
      </div>
    </div>
  );
}
