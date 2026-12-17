export interface ErdColumnItem {
  name: string;
  type: string;
  key?: 'PK' | 'FK' | 'UQ' | 'IDX';
}

export interface ErdTableItem {
  id: string;
  tableName: string;
  roleLabel: string;
  x: number;
  y: number;
  columns: ErdColumnItem[];
}

export interface ErdRelationItem {
  id: string;
  fromTableId: string;
  toTableId: string;
  cardinality: '1:N' | '1:1' | 'N:1' | 'ASYNC';
  label: string;
}

interface ErdModelSvgProps {
  tables: ErdTableItem[];
  relations: ErdRelationItem[];
  domainTitle: string;
}

const BOX_W = 286;
const BOX_H = 128;

function keyBadgeColors(key?: ErdColumnItem['key']) {
  switch (key) {
    case 'PK':
      return { bg: '#2563eb', text: '#ffffff' };
    case 'FK':
      return { bg: '#7c3aed', text: '#ffffff' };
    case 'UQ':
      return { bg: '#059669', text: '#ffffff' };
    case 'IDX':
      return { bg: '#d97706', text: '#ffffff' };
    default:
      return null;
  }
}

export function ErdModelSvg({ tables, relations, domainTitle }: ErdModelSvgProps) {
  const tableMap = new Map(tables.map((t) => [t.id, t]));

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>🗄️ {domainTitle} — 실전 ERD (테이블 관계 · PK/FK/UNIQUE/INDEX 모델링)</span>
        <span style={{ color: 'var(--brand)', whiteSpace: 'nowrap' }}>
          PK=고유키 · FK=참조키 · UQ=중복금지 · IDX=고속목차
        </span>
      </div>

      <svg
        viewBox="0 0 846 322"
        className="visual-model-svg"
        role="img"
        aria-label={`${domainTitle} 데이터베이스 ERD 관계 다이어그램`}
      >
        <defs>
          <marker id="erd-arrow-sync" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
          </marker>
          <marker id="erd-arrow-async" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed" />
          </marker>
        </defs>

        {/* Relation Connectors */}
        {relations.map((rel) => {
          const from = tableMap.get(rel.fromTableId);
          const to = tableMap.get(rel.toTableId);
          if (!from || !to) return null;

          const fCx = from.x + BOX_W / 2;
          const fCy = from.y + BOX_H / 2;
          const tCx = to.x + BOX_W / 2;
          const tCy = to.y + BOX_H / 2;

          let x1 = fCx;
          let y1 = fCy;
          let x2 = tCx;
          let y2 = tCy;

          const sameCol = Math.abs(from.x - to.x) < 40;
          const sameRow = Math.abs(from.y - to.y) < 40;

          if (sameCol) {
            const down = to.y > from.y;
            y1 = down ? from.y + BOX_H : from.y;
            y2 = down ? to.y - 4 : to.y + BOX_H + 4;
          } else if (sameRow) {
            const right = to.x > from.x;
            x1 = right ? from.x + BOX_W : from.x;
            x2 = right ? to.x - 4 : to.x + BOX_W + 4;
          } else {
            // Diagonal across columns
            const right = to.x > from.x;
            x1 = right ? from.x + BOX_W : from.x;
            y1 = from.y + BOX_H / 2;
            x2 = right ? to.x - 4 : to.x + BOX_W + 4;
            y2 = to.y + BOX_H / 2;
          }

          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const isAsync = rel.cardinality === 'ASYNC';
          const color = isAsync ? '#7c3aed' : '#2563eb';
          const labelW = Math.max(92, rel.label.length * 6.8 + 38);

          return (
            <g key={rel.id}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={color}
                strokeWidth="2.2"
                strokeDasharray={isAsync ? '6 4' : undefined}
                className={isAsync ? 'svg-flow-pipe' : undefined}
                markerEnd={isAsync ? 'url(#erd-arrow-async)' : 'url(#erd-arrow-sync)'}
              />
              <g transform={`translate(${mx}, ${my})`}>
                <rect
                  x={-labelW / 2}
                  y="-11"
                  width={labelW}
                  height="22"
                  rx="11"
                  fill="#ffffff"
                  stroke={color}
                  strokeWidth="1.2"
                />
                <text x="0" y="3.5" textAnchor="middle" fontSize="9" fontWeight="800" fill={color}>
                  [{rel.cardinality}] {rel.label}
                </text>
              </g>
            </g>
          );
        })}

        {/* Table Boxes */}
        {tables.map((tbl) => (
          <g key={tbl.id} transform={`translate(${tbl.x}, ${tbl.y})`}>
            <rect
              x="0"
              y="0"
              width={BOX_W}
              height={BOX_H}
              rx="10"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            {/* Header */}
            <path
              d={`M 0 10 Q 0 0 10 0 L ${BOX_W - 10} 0 Q ${BOX_W} 0 ${BOX_W} 10 L ${BOX_W} 38 L 0 38 Z`}
              fill="#0f172a"
            />
            <text x="12" y="17" fontSize="11" fontWeight="800" fill="#ffffff" fontFamily="monospace">
              {tbl.tableName}
            </text>
            <text x="12" y="31" fontSize="8.8" fontWeight="600" fill="#94a3b8">
              {tbl.roleLabel}
            </text>

            {/* Columns */}
            {tbl.columns.slice(0, 4).map((col, idx) => {
              const rowY = 55 + idx * 20;
              const badge = keyBadgeColors(col.key);
              return (
                <g key={col.name}>
                  {idx > 0 && (
                    <line x1="10" y1={rowY - 13} x2={BOX_W - 10} y2={rowY - 13} stroke="#f1f5f9" strokeWidth="1" />
                  )}
                  {badge ? (
                    <>
                      <rect x="10" y={rowY - 10} width="28" height="14" rx="4" fill={badge.bg} />
                      <text x="24" y={rowY} textAnchor="middle" fontSize="7.8" fontWeight="800" fill={badge.text}>
                        {col.key}
                      </text>
                    </>
                  ) : (
                    <circle cx="24" cy={rowY - 3} r="2.5" fill="#cbd5e1" />
                  )}
                  <text x="46" y={rowY} fontSize="10" fontWeight="700" fill="#0f172a" fontFamily="monospace">
                    {col.name}
                  </text>
                  <text
                    x={BOX_W - 10}
                    y={rowY}
                    textAnchor="end"
                    fontSize="9.2"
                    fontWeight="600"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {col.type}
                  </text>
                </g>
              );
            })}
          </g>
        ))}
      </svg>
    </div>
  );
}
