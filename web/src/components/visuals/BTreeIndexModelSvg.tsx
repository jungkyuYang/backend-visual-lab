interface BTreeIndexModelSvgProps {
  sku: string;
  noIdxMs: number | null;
  withIdxMs: number | null;
}

export function BTreeIndexModelSvg({ sku, noIdxMs, withIdxMs }: BTreeIndexModelSvgProps) {
  const speedup =
    noIdxMs !== null && withIdxMs !== null && withIdxMs > 0
      ? Math.round(noIdxMs / withIdxMs)
      : null;

  // 80 grid cells representing 100,000 rows; target near cell #69 (~87%)
  const cells = Array.from({ length: 80 }, (_, idx) => idx);
  const targetCell = 69;

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>🌲 10만 행 디스크 Full Scan vs B-Tree 3홉 탐색 구조 비교 모델</span>
        <span style={{ color: speedup ? 'var(--ok)' : 'var(--brand)' }}>
          {speedup ? `⚡ 실측 속도 차이: 약 ${speedup}배 빠름 (${noIdxMs}ms → ${withIdxMs}ms)` : `검색 대상: ${sku}`}
        </span>
      </div>

      <svg
        viewBox="0 0 860 295"
        className="visual-model-svg"
        role="img"
        aria-label="Full Table Scan과 B-Tree 인덱스 3홉 탐색 비교 시각화"
      >
        {/* Left Box: Full Table Scan O(N) */}
        <rect x="12" y="14" width="404" height="266" rx="14" fill="#fef2f2" stroke="#fecaca" strokeWidth="1.8" />
        <text x="28" y="40" fontSize="12.5" fontWeight="800" fill="#991b1b">
          🐢 인덱스 없음: Full Table Scan · O(N)
        </text>
        <text x="400" y="40" textAnchor="end" fontSize="12" fontWeight="800" fill="#dc2626">
          {noIdxMs !== null ? `${noIdxMs} ms` : '미측정'}
        </text>
        <text x="28" y="58" fontSize="10.5" fill="#7f1d1d">
          1번 블록부터 87,654번째까지 100,000개 행을 처음부터 끝까지 전부 훑음
        </text>

        {/* 10x8 Page Grid */}
        {cells.map((idx) => {
          const col = idx % 10;
          const row = Math.floor(idx / 10);
          const x = 28 + col * 37;
          const y = 74 + row * 21;
          const isTarget = idx === targetCell;
          const isScanned = idx <= targetCell;
          return (
            <rect
              key={idx}
              x={x}
              y={y}
              width="31"
              height="15"
              rx="3"
              fill={isTarget ? '#dc2626' : isScanned ? '#fca5a5' : '#ffffff'}
              stroke={isTarget ? '#7f1d1d' : '#f87171'}
              strokeWidth={isTarget ? 1.8 : 0.8}
            />
          );
        })}
        <text x="28" y="264" fontSize="10.5" fontWeight="700" fill="#991b1b">
          🔴 스캔한 블록: 약 87,654 / 100,000행 (SCAN stage3_products_no_idx)
        </text>

        {/* Right Box: B-Tree Index O(log N) */}
        <rect x="434" y="14" width="414" height="266" rx="14" fill="#ecfdf5" stroke="#a7f3d0" strokeWidth="1.8" />
        <text x="450" y="40" fontSize="12.5" fontWeight="800" fill="#065f46">
          ⚡ B-Tree 인덱스: 3홉 점프 탐색 · O(log N)
        </text>
        <text x="832" y="40" textAnchor="end" fontSize="12" fontWeight="800" fill="#059669">
          {withIdxMs !== null ? `${withIdxMs} ms` : '미측정'}
        </text>
        <text x="450" y="58" fontSize="10.5" fill="#047857">
          정렬된 트리 목차에서 범위를 좁혀 단 3번 점프로 즉시 행 위치(RowID) 도달
        </text>

        {/* B-Tree Edges */}
        {/* Root -> 3 Branches */}
        <line x1="641" y1="104" x2="518" y2="144" stroke="#cbd5e1" strokeWidth="1.5" />
        <line x1="641" y1="104" x2="641" y2="144" stroke="#cbd5e1" strokeWidth="1.5" />
        <line x1="641" y1="104" x2="764" y2="144" stroke="#059669" strokeWidth="3" className="svg-flow-pipe" />

        {/* Right Branch -> 3 Leaves */}
        <line x1="764" y1="176" x2="670" y2="212" stroke="#cbd5e1" strokeWidth="1.5" />
        <line x1="764" y1="176" x2="764" y2="212" stroke="#059669" strokeWidth="3" className="svg-flow-pipe" />

        {/* Root Node */}
        <rect x="556" y="72" width="170" height="32" rx="8" fill="#059669" />
        <text x="641" y="92" textAnchor="middle" fontSize="11" fontWeight="800" fill="#ffffff">
          ① Root [000001 ~ 100000]
        </text>

        {/* Branch Nodes */}
        <rect x="456" y="144" width="114" height="32" rx="8" fill="#ffffff" stroke="#cbd5e1" />
        <text x="513" y="164" textAnchor="middle" fontSize="10" fontWeight="700" fill="#94a3b8">
          000001 ~ 040000
        </text>

        <rect x="584" y="144" width="114" height="32" rx="8" fill="#ffffff" stroke="#cbd5e1" />
        <text x="641" y="164" textAnchor="middle" fontSize="10" fontWeight="700" fill="#94a3b8">
          040001 ~ 080000
        </text>

        <rect x="708" y="144" width="124" height="32" rx="8" fill="#10b981" stroke="#047857" strokeWidth="2" />
        <text x="770" y="164" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#ffffff">
          ② 080001 ~ 100000
        </text>

        {/* Leaf Nodes */}
        <rect x="606" y="212" width="102" height="30" rx="8" fill="#ffffff" stroke="#cbd5e1" />
        <text x="657" y="231" textAnchor="middle" fontSize="9.5" fill="#94a3b8">
          080001~085000
        </text>

        <rect x="716" y="210" width="120" height="34" rx="8" fill="#2563eb" />
        <text x="776" y="231" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#ffffff">
          ③ {sku} 🎯
        </text>

        <text x="450" y="264" fontSize="10.5" fontWeight="700" fill="#065f46">
          🟢 탐색 횟수: 단 3홉 (SEARCH USING INDEX idx_stage3_sku)
        </text>
      </svg>
    </div>
  );
}
