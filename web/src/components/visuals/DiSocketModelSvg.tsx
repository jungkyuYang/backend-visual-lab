interface DiSocketModelSvgProps {
  storage: 'sqlite' | 'memory';
  onSelectStorage: (driver: 'sqlite' | 'memory') => void;
}

export function DiSocketModelSvg({ storage, onSelectStorage }: DiSocketModelSvgProps) {
  const isSqlite = storage === 'sqlite';

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>🔌 스파게티 결합(좌) vs Port & Adapter 플러그 소켓(우 · 아래 어댑터를 클릭해 교체해보세요!)</span>
        <span style={{ color: isSqlite ? 'var(--ok)' : '#7c3aed' }}>
          현재 소켓에 꽂힌 저장소: {isSqlite ? '💾 SQLite 파일 DB' : '⚡ In-Memory Map'}
        </span>
      </div>

      <svg
        viewBox="0 0 860 304"
        className="visual-model-svg"
        role="img"
        aria-label="스파게티 코드 결합과 4계층 DI Port and Adapter 소켓 비교 모델"
      >
        <defs>
          <marker id="di-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
          </marker>
          <marker id="di-err" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626" />
          </marker>
        </defs>

        {/* Left: Spaghetti Mess */}
        <rect x="12" y="14" width="320" height="276" rx="14" fill="#fef2f2" stroke="#fecaca" strokeWidth="1.8" />
        <text x="172" y="38" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#991b1b">
          🍝 1파일 스파게티 코드 (강한 결합)
        </text>
        <text x="172" y="55" textAnchor="middle" fontSize="10" fill="#7f1d1d">
          DB를 바꾸면 HTTP·비즈니스 로직·에러 처리가 줄줄이 깨짐
        </text>

        {/* Tangled red lines */}
        <line x1="92" y1="106" x2="242" y2="210" stroke="#ef4444" strokeWidth="1.8" strokeDasharray="4 3" markerEnd="url(#di-err)" />
        <line x1="242" y1="106" x2="92" y2="210" stroke="#ef4444" strokeWidth="1.8" strokeDasharray="4 3" markerEnd="url(#di-err)" />
        <line x1="138" y1="98" x2="198" y2="98" stroke="#ef4444" strokeWidth="1.8" markerEnd="url(#di-err)" />
        <line x1="138" y1="222" x2="198" y2="222" stroke="#ef4444" strokeWidth="1.8" markerEnd="url(#di-err)" />
        <line x1="86" y1="126" x2="86" y2="196" stroke="#ef4444" strokeWidth="1.8" markerEnd="url(#di-err)" />
        <line x1="252" y1="126" x2="252" y2="196" stroke="#ef4444" strokeWidth="1.8" markerEnd="url(#di-err)" />

        <rect x="34" y="76" width="104" height="44" rx="10" fill="#ffffff" stroke="#fca5a5" strokeWidth="1.5" />
        <text x="86" y="102" textAnchor="middle" fontSize="11" fontWeight="800" fill="#991b1b">HTTP 파싱</text>

        <rect x="200" y="76" width="104" height="44" rx="10" fill="#ffffff" stroke="#fca5a5" strokeWidth="1.5" />
        <text x="252" y="102" textAnchor="middle" fontSize="11" fontWeight="800" fill="#991b1b">할인 규칙</text>

        <rect x="34" y="200" width="104" height="44" rx="10" fill="#ffffff" stroke="#fca5a5" strokeWidth="1.5" />
        <text x="86" y="226" textAnchor="middle" fontSize="11" fontWeight="800" fill="#991b1b">SQLite SQL</text>

        <rect x="200" y="200" width="104" height="44" rx="10" fill="#ffffff" stroke="#fca5a5" strokeWidth="1.5" />
        <text x="252" y="226" textAnchor="middle" fontSize="11" fontWeight="800" fill="#991b1b">에러 응답</text>

        <text x="172" y="272" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#dc2626">
          ❌ 단위 테스트 불가 · 저장소 교체 시 전면 수정
        </text>

        {/* Right: Clean 4-Layer + DI Socket */}
        <rect x="352" y="14" width="496" height="276" rx="14" fill="#f0fdf4" stroke="#a7f3d0" strokeWidth="1.8" />
        <text x="600" y="38" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#065f46">
          🏛️ 4계층 분리 + DI 플러그 소켓 (Stage 7 실제 구조)
        </text>

        {/* Top 3 Fixed Layers */}
        <rect x="376" y="54" width="132" height="46" rx="10" fill="#ffffff" stroke="#10b981" strokeWidth="1.8" />
        <text x="442" y="74" textAnchor="middle" fontSize="11" fontWeight="800" fill="#064e3b">1. Middleware</text>
        <text x="442" y="90" textAnchor="middle" fontSize="9.5" fill="#475569">Request ID · 시간</text>

        <line x1="508" y1="77" x2="532" y2="77" stroke="#059669" strokeWidth="2.5" className="svg-flow-pipe" markerEnd="url(#di-ok)" />

        <rect x="536" y="54" width="132" height="46" rx="10" fill="#ffffff" stroke="#10b981" strokeWidth="1.8" />
        <text x="602" y="74" textAnchor="middle" fontSize="11" fontWeight="800" fill="#064e3b">2. Controller</text>
        <text x="602" y="90" textAnchor="middle" fontSize="9.5" fill="#475569">HTTP ↔ JSON 번역</text>

        <line x1="668" y1="77" x2="692" y2="77" stroke="#059669" strokeWidth="2.5" className="svg-flow-pipe" markerEnd="url(#di-ok)" />

        <rect x="696" y="54" width="132" height="46" rx="10" fill="#eff6ff" stroke="#2563eb" strokeWidth="2.2" />
        <text x="762" y="74" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1e3a8a">3. Service (고정!)</text>
        <text x="762" y="90" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#2563eb">순수 규칙 0줄 수정</text>

        {/* Arrow Down to Port Socket */}
        <line x1="762" y1="100" x2="762" y2="128" stroke="#2563eb" strokeWidth="2.5" className="svg-flow-pipe" markerEnd="url(#di-ok)" />

        {/* Port Socket Bar */}
        <rect x="444" y="132" width="384" height="32" rx="8" fill="#1e293b" />
        <text x="636" y="152" textAnchor="middle" fontSize="11" fontWeight="800" fill="#38bdf8">
          🔌 Port 인터페이스: CouponRepository (findByCode · save)
        </text>

        {/* Two Clickable Adapter Plugs */}
        <g onClick={() => onSelectStorage('sqlite')} style={{ cursor: 'pointer' }}>
          <line
            x1="528"
            y1="164"
            x2="528"
            y2="196"
            stroke={isSqlite ? '#059669' : '#cbd5e1'}
            strokeWidth={isSqlite ? 3.5 : 2}
            strokeDasharray={isSqlite ? undefined : '4 4'}
            className={isSqlite ? 'svg-flow-pipe' : undefined}
          />
          <rect
            x="444"
            y="196"
            width="168"
            height="64"
            rx="12"
            fill={isSqlite ? '#ecfdf5' : '#f8fafc'}
            stroke={isSqlite ? '#059669' : '#cbd5e1'}
            strokeWidth={isSqlite ? 2.5 : 1.5}
          />
          <text x="528" y="220" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={isSqlite ? '#065f46' : '#64748b'}>
            💾 SQLite Adapter
          </text>
          <text x="528" y="238" textAnchor="middle" fontSize="10" fill="#475569">
            {isSqlite ? '✅ 현재 소켓에 연결됨' : '클릭해서 연결하기'}
          </text>
        </g>

        <g onClick={() => onSelectStorage('memory')} style={{ cursor: 'pointer' }}>
          <line
            x1="744"
            y1="164"
            x2="744"
            y2="196"
            stroke={!isSqlite ? '#7c3aed' : '#cbd5e1'}
            strokeWidth={!isSqlite ? 3.5 : 2}
            strokeDasharray={!isSqlite ? undefined : '4 4'}
            className={!isSqlite ? 'svg-flow-pipe' : undefined}
          />
          <rect
            x="660"
            y="196"
            width="168"
            height="64"
            rx="12"
            fill={!isSqlite ? '#f5f3ff' : '#f8fafc'}
            stroke={!isSqlite ? '#7c3aed' : '#cbd5e1'}
            strokeWidth={!isSqlite ? 2.5 : 1.5}
          />
          <text x="744" y="220" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={!isSqlite ? '#5b21b6' : '#64748b'}>
            ⚡ In-Memory Adapter
          </text>
          <text x="744" y="238" textAnchor="middle" fontSize="10" fill="#475569">
            {!isSqlite ? '✅ 현재 소켓에 연결됨' : '클릭해서 연결하기'}
          </text>
        </g>

        <text x="600" y="280" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#047857">
          ✅ Service는 소켓(인터페이스)만 바라보므로 DB를 갈아끼워도 코드 변경 0줄!
        </text>
      </svg>
    </div>
  );
}
