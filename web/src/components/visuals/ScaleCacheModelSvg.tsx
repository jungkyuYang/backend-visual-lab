interface ScaleCacheModelSvgProps {
  naiveDbHits: number | null;
  singleflightDbHits: number | null;
  pubsubMode: 'local' | 'pubsub' | null;
  nodeACount: number;
  nodeBCount: number;
}

export function ScaleCacheModelSvg({
  naiveDbHits,
  singleflightDbHits,
  pubsubMode,
  nodeACount,
  nodeBCount,
}: ScaleCacheModelSvgProps) {
  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>🚀 Cache Stampede vs Singleflight(좌) & 멀티노드 Pub/Sub 브로드캐스트(우)</span>
        <span style={{ color: 'var(--brand)' }}>
          DB 타격: {naiveDbHits ?? '15'}회 → {singleflightDbHits ?? '1'}회 · Node A({nodeACount}) / Node B({nodeBCount})
        </span>
      </div>

      <svg
        viewBox="0 0 860 226"
        className="visual-model-svg"
        role="img"
        aria-label="Cache Stampede Singleflight 요청 합치기와 다중 서버 Pub/Sub 동기화 모델"
      >
        <defs>
          <marker id="sc-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
          <marker id="sc-err" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626" />
          </marker>
          <marker id="sc-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
          </marker>
        </defs>

        {/* Left: Singleflight Funnel */}
        <rect x="12" y="14" width="406" height="198" rx="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
        <text x="28" y="38" fontSize="12" fontWeight="800" fill="#0f172a">
          ⚡ 동시 15요청 캐시 만료: Stampede vs Singleflight
        </text>

        {/* Top lane: Naive 15 -> 15 DB */}
        <rect x="26" y="54" width="110" height="44" rx="8" fill="#fef2f2" stroke="#fca5a5" />
        <text x="81" y="74" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#991b1b">15명 동시 돌격</text>
        <text x="81" y="90" textAnchor="middle" fontSize="9.5" fill="#dc2626">Naive Cache</text>

        <line x1="136" y1="68" x2="274" y2="68" stroke="#dc2626" strokeWidth="2" className="svg-flow-pipe" markerEnd="url(#sc-err)" />
        <line x1="136" y1="76" x2="274" y2="76" stroke="#dc2626" strokeWidth="2" className="svg-flow-pipe" markerEnd="url(#sc-err)" />
        <line x1="136" y1="84" x2="274" y2="84" stroke="#dc2626" strokeWidth="2" className="svg-flow-pipe" markerEnd="url(#sc-err)" />
        <text x="205" y="61" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#dc2626">전원 DB 폭격!</text>

        <rect x="280" y="54" width="122" height="44" rx="8" fill="#dc2626" />
        <text x="341" y="74" textAnchor="middle" fontSize="12" fontWeight="900" fill="#ffffff">
          DB {naiveDbHits ?? 15}회 호출
        </text>
        <text x="341" y="90" textAnchor="middle" fontSize="9.5" fill="#fecaca">DB 마비 위험 💥</text>

        {/* Bottom lane: Singleflight 15 -> 1 DB */}
        <rect x="26" y="132" width="110" height="48" rx="8" fill="#eff6ff" stroke="#93c5fd" />
        <text x="81" y="153" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#1e3a8a">15명 동시 돌격</text>
        <text x="81" y="169" textAnchor="middle" fontSize="9.5" fill="#2563eb">Singleflight</text>

        <line x1="136" y1="156" x2="176" y2="156" stroke="#2563eb" strokeWidth="3" className="svg-flow-pipe" markerEnd="url(#sc-blue)" />

        <rect x="182" y="132" width="66" height="48" rx="8" fill="#1e3a8a" />
        <text x="215" y="153" textAnchor="middle" fontSize="10" fontWeight="800" fill="#ffffff">합치기</text>
        <text x="215" y="168" textAnchor="middle" fontSize="9" fill="#93c5fd">1+14대기</text>

        <line x1="248" y1="156" x2="274" y2="156" stroke="#10b981" strokeWidth="3" className="svg-flow-pipe" markerEnd="url(#sc-ok)" />

        <rect x="280" y="132" width="122" height="48" rx="8" fill="#059669" />
        <text x="341" y="153" textAnchor="middle" fontSize="12" fontWeight="900" fill="#ffffff">
          DB {singleflightDbHits ?? 1}회만 호출
        </text>
        <text x="341" y="169" textAnchor="middle" fontSize="9.5" fill="#d1fae5">93% 부하 절감 🛡️</text>

        {/* Right: Multi-Node Pub/Sub */}
        <rect x="434" y="14" width="414" height="198" rx="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
        <text x="450" y="38" fontSize="12" fontWeight="800" fill="#0f172a">
          📡 서버 2대 수평 확장: Local 단절 vs 중앙 Pub/Sub
        </text>

        {/* Node A */}
        <rect x="454" y="128" width="136" height="64" rx="12" fill="#eff6ff" stroke="#2563eb" strokeWidth="2" />
        <text x="522" y="152" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#1e3a8a">Server Node A</text>
        <text x="522" y="172" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#2563eb">
          수신 {nodeACount}건 (발신지)
        </text>

        {/* Central Broker */}
        <rect
          x="568"
          y="54"
          width="148"
          height="46"
          rx="23"
          fill={pubsubMode === 'local' ? '#f8fafc' : '#1e293b'}
          stroke={pubsubMode === 'local' ? '#cbd5e1' : '#38bdf8'}
          strokeWidth="2"
          strokeDasharray={pubsubMode === 'local' ? '4 4' : undefined}
        />
        <text
          x="642"
          y="81"
          textAnchor="middle"
          fontSize="11"
          fontWeight="800"
          fill={pubsubMode === 'local' ? '#94a3b8' : '#38bdf8'}
        >
          {pubsubMode === 'local' ? '❌ 브로커 미사용' : '📡 Redis Pub/Sub'}
        </text>

        {/* Node B */}
        <rect
          x="694"
          y="128"
          width="136"
          height="64"
          rx="12"
          fill={pubsubMode === 'local' ? '#fef2f2' : '#ecfdf5'}
          stroke={pubsubMode === 'local' ? '#dc2626' : '#10b981'}
          strokeWidth="2"
        />
        <text
          x="762"
          y="152"
          textAnchor="middle"
          fontSize="11.5"
          fontWeight="800"
          fill={pubsubMode === 'local' ? '#991b1b' : '#065f46'}
        >
          Server Node B
        </text>
        <text
          x="762"
          y="172"
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="700"
          fill={pubsubMode === 'local' ? '#dc2626' : '#059669'}
        >
          {pubsubMode === 'local' ? `수신 ${nodeBCount}건 (놓침!)` : `수신 ${nodeBCount}건 (동기화)`}
        </text>

        {/* Arrows Node A -> Broker -> Node B */}
        <path
          d="M 522 128 Q 528 77 564 77"
          fill="none"
          stroke={pubsubMode === 'local' ? '#cbd5e1' : '#2563eb'}
          strokeWidth="2.4"
          className={pubsubMode !== 'local' ? 'svg-flow-pipe' : undefined}
          markerEnd={pubsubMode === 'local' ? undefined : 'url(#sc-blue)'}
        />
        <path
          d="M 716 77 Q 760 77 762 124"
          fill="none"
          stroke={pubsubMode === 'local' ? '#dc2626' : '#10b981'}
          strokeWidth="2.4"
          strokeDasharray={pubsubMode === 'local' ? '4 4' : undefined}
          className={pubsubMode !== 'local' ? 'svg-flow-pipe' : undefined}
          markerEnd={pubsubMode === 'local' ? 'url(#sc-err)' : 'url(#sc-ok)'}
        />
      </svg>
    </div>
  );
}
