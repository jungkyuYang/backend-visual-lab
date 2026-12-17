interface AuthRefreshModelSvgProps {
  raceMode: 'idle' | 'naive' | 'single-flight';
  successCount: number;
  failCount: number;
}

export function AuthRefreshModelSvg({
  raceMode,
  successCount,
  failCount,
}: AuthRefreshModelSvgProps) {
  const isNaive = raceMode === 'naive';
  const isQueue = raceMode === 'single-flight';

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>🔐 동시 401 토큰 만료 시 Naive 5중 충돌 vs Single-Flight Queue 모델</span>
        <span style={{ color: isNaive ? 'var(--err)' : isQueue ? 'var(--ok)' : 'var(--ink-muted)' }}>
          {isNaive
            ? `💥 5개 동시 /refresh → 1개만 성공, 4개 TOKEN_REUSE_DETECTED (${successCount}/5)`
            : isQueue
              ? `🛡️ Single-Flight Queue → /refresh 단 1회 호출 후 5/5 전부 200 OK!`
              : '아래 Naive vs Single-Flight 버튼을 눌러 동시 갱신 차이를 비교하세요'}
        </span>
      </div>

      <svg
        viewBox="0 0 860 246"
        className="visual-model-svg"
        role="img"
        aria-label="만료된 토큰으로 5개 동시 요청 시 Naive 충돌과 Single-Flight Promise Queue 비교 모델"
      >
        <defs>
          <marker id="a2-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
          <marker id="a2-err" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626" />
          </marker>
        </defs>

        {/* Left: Naive 5-way Collision */}
        <rect
          x="12"
          y="14"
          width="408"
          height="218"
          rx="14"
          fill={isNaive ? '#fef2f2' : '#ffffff'}
          stroke={isNaive ? '#dc2626' : '#e2e8f0'}
          strokeWidth={isNaive ? 2.2 : 1.5}
        />
        <text x="28" y="38" fontSize="12" fontWeight="800" fill="#991b1b">
          💥 Naive 클라이언트 (락 없음 · 5번 동시 /refresh)
        </text>
        {[0, 1, 2, 3, 4].map((i) => {
          const y = 64 + i * 32;
          const ok = i === 0;
          return (
            <g key={i}>
              <rect x="26" y={y - 10} width="84" height="22" rx="6" fill="#f1f5f9" stroke="#cbd5e1" />
              <text x="68" y={y + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">
                API #{i + 1} (401)
              </text>
              <line
                x1="110"
                y1={y + 1}
                x2="242"
                y2={y + 1}
                stroke={ok ? '#10b981' : '#dc2626'}
                strokeWidth="2"
                className={isNaive ? 'svg-flow-pipe' : undefined}
                markerEnd={ok ? 'url(#a2-ok)' : 'url(#a2-err)'}
              />
              <rect
                x="248"
                y={y - 10}
                width="156"
                height="22"
                rx="6"
                fill={ok ? '#ecfdf5' : '#fee2e2'}
                stroke={ok ? '#6ee7b7' : '#fca5a5'}
              />
              <text x="326" y={y + 4} textAnchor="middle" fontSize="9.5" fontWeight="800" fill={ok ? '#065f46' : '#b91c1c'}>
                {ok ? '✅ 1등 회전 성공 (200)' : '❌ 폐기 토큰 재사용 (401)'}
              </text>
            </g>
          );
        })}

        {/* Right: Single-Flight Promise Queue */}
        <rect
          x="436"
          y="14"
          width="412"
          height="218"
          rx="14"
          fill={isQueue ? '#ecfdf5' : '#ffffff'}
          stroke={isQueue ? '#059669' : '#e2e8f0'}
          strokeWidth={isQueue ? 2.2 : 1.5}
        />
        <text x="452" y="38" fontSize="12" fontWeight="800" fill="#065f46">
          🛡️ Senior Single-Flight Queue (공유 Promise 1회 갱신)
        </text>

        {/* 5 Callers merging into 1 Queue */}
        {[0, 1, 2, 3, 4].map((i) => {
          const y = 64 + i * 32;
          return (
            <g key={i}>
              <rect x="450" y={y - 10} width="78" height="22" rx="6" fill="#eff6ff" stroke="#bfdbfe" />
              <text x="489" y={y + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#1e3a8a">
                API #{i + 1}
              </text>
              <line x1="528" y1={y + 1} x2="584" y2="128" stroke="#2563eb" strokeWidth="1.8" className={isQueue ? 'svg-flow-pipe' : undefined} />
            </g>
          );
        })}

        {/* Single-Flight Gate Box */}
        <rect x="586" y="88" width="112" height="80" rx="12" fill="#1e3a8a" />
        <text x="642" y="114" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#ffffff">
          Single-Flight
        </text>
        <text x="642" y="132" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#93c5fd">
          refreshPromise
        </text>
        <text x="642" y="152" textAnchor="middle" fontSize="10" fontWeight="800" fill="#34d399">
          딱 1회만 /refresh!
        </text>

        {/* Single arrow to Server -> Fan out 5/5 200 OK */}
        <line x1="698" y1="128" x2="732" y2="128" stroke="#10b981" strokeWidth="3" className={isQueue ? 'svg-flow-pipe' : undefined} markerEnd="url(#a2-ok)" />

        <rect x="738" y="72" width="96" height="112" rx="12" fill="#ecfdf5" stroke="#10b981" strokeWidth="2" />
        <text x="786" y="106" textAnchor="middle" fontSize="18" fontWeight="900" fill="#059669">
          {isQueue ? `${successCount}/5` : '5/5'}
        </text>
        <text x="786" y="128" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#065f46">
          전원 200 OK
        </text>
        <text x="786" y="148" textAnchor="middle" fontSize="9.5" fill="#475569">
          새 토큰 공유 재시도
        </text>
        <text x="786" y="166" textAnchor="middle" fontSize="9.5" fill="#059669">
          실패 {isQueue ? failCount : 0}건
        </text>
      </svg>
    </div>
  );
}
