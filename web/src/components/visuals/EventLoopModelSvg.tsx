interface EventLoopModelSvgProps {
  mode: 'idle' | 'sync' | 'worker';
  busy: boolean;
  avgPingMs: number | null;
  heavyMs: number | null;
}

export function EventLoopModelSvg({ mode, busy, avgPingMs, heavyMs }: EventLoopModelSvgProps) {
  const isBlocked = mode === 'sync';
  const isWorker = mode === 'worker';

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>⚙️ Node.js Event Loop & Worker Thread 시각 모델</span>
        <span style={{ color: isBlocked ? 'var(--err)' : isWorker ? 'var(--ok)' : 'var(--ink-muted)' }}>
          {busy
            ? '실시간 요청 실행 중...'
            : isBlocked
              ? `메인 스레드 600ms 정지 → 대기열 5개 꽉 막힘 (평균 ${avgPingMs ?? 0}ms)`
              : isWorker
                ? `Worker Thread 분리 → 메인 링 계속 회전 (ping 평균 ${avgPingMs ?? 0}ms!)`
                : '위 실험 버튼을 누르면 메인 링과 Worker 링의 차이를 실시간으로 보여줍니다'}
        </span>
      </div>

      <svg
        viewBox="0 0 860 280"
        className="visual-model-svg"
        role="img"
        aria-label="Node.js Event Loop 블로킹과 Worker Thread 오프로드 비교 모델"
      >
        <defs>
          <marker id="el-arrow-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
          <marker id="el-arrow-err" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626" />
          </marker>
          <marker id="el-arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
          </marker>
        </defs>

        {/* Left: Incoming Queue */}
        <rect x="16" y="28" width="208" height="224" rx="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
        <text x="120" y="52" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#334155">
          도착한 요청 대기열 (Event Queue)
        </text>

        {/* 5 Light Ping Marbles */}
        {[0, 1, 2, 3, 4].map((i) => {
          const y = 78 + i * 32;
          return (
            <g key={i}>
              <rect
                x="34"
                y={y - 12}
                width="172"
                height="24"
                rx="12"
                fill={isBlocked ? '#fef2f2' : '#ecfdf5'}
                stroke={isBlocked ? '#fca5a5' : '#6ee7b7'}
              />
              <circle cx="50" cy={y} r="6" fill={isBlocked ? '#dc2626' : '#10b981'} />
              <text x="64" y={y + 4} fontSize="11" fontWeight="700" fill={isBlocked ? '#991b1b' : '#065f46'}>
                GET /ping #{i + 1} {isBlocked ? '⏳ 대기중!' : isWorker ? '⚡ 즉시통과' : ''}
              </text>
            </g>
          );
        })}

        {/* Pipe Queue -> Main Loop */}
        <line
          x1="224"
          y1="140"
          x2="302"
          y2="140"
          stroke={isBlocked ? '#dc2626' : '#10b981'}
          strokeWidth="3"
          className={!isBlocked ? 'svg-flow-pipe' : undefined}
          markerEnd={isBlocked ? 'url(#el-arrow-err)' : 'url(#el-arrow-ok)'}
        />

        {/* Center: Main Thread Event Loop Ring */}
        <rect
          x="312"
          y="22"
          width="246"
          height="236"
          rx="16"
          fill={isBlocked ? '#fef2f2' : '#ffffff'}
          stroke={isBlocked ? '#dc2626' : '#2563eb'}
          strokeWidth="2"
        />
        <text
          x="435"
          y="46"
          textAnchor="middle"
          fontSize="12"
          fontWeight="800"
          fill={isBlocked ? '#b91c1c' : '#1d4ed8'}
        >
          메인 스레드 (1인 셰프 · Event Loop)
        </text>

        {/* Spinning or Frozen Ring */}
        <g transform="translate(435, 142)">
          <circle
            r="64"
            fill="none"
            stroke={isBlocked ? '#fecaca' : '#dbeafe'}
            strokeWidth="12"
          />
          <circle
            r="64"
            fill="none"
            stroke={isBlocked ? '#dc2626' : '#2563eb'}
            strokeWidth="12"
            strokeDasharray={isBlocked ? '220 200' : '90 50'}
            strokeLinecap="round"
            className={!isBlocked ? 'svg-spin-ring' : undefined}
          />
          <circle r="44" fill={isBlocked ? '#fee2e2' : '#eff6ff'} />
          <text y="-6" textAnchor="middle" fontSize="12" fontWeight="800" fill={isBlocked ? '#991b1b' : '#1e3a8a'}>
            {isBlocked ? '🔒 BLOCKED' : '🔄 RUNNING'}
          </text>
          <text y="12" textAnchor="middle" fontSize="9" fontWeight="700" fill="#475569">
            {isBlocked ? `CPU 점유 (${heavyMs ?? 600}ms)` : 'ping 1ms 즉시 처리'}
          </text>
        </g>

        {/* Right Top: Fast Response Exit */}
        <line
          x1="558"
          y1="96"
          x2="632"
          y2="96"
          stroke={isBlocked ? '#cbd5e1' : '#10b981'}
          strokeWidth="3"
          className={!isBlocked ? 'svg-flow-pipe' : undefined}
          markerEnd="url(#el-arrow-ok)"
        />
        <rect
          x="642"
          y="28"
          width="202"
          height="104"
          rx="14"
          fill={isBlocked ? '#fef2f2' : '#ecfdf5'}
          stroke={isBlocked ? '#fca5a5' : '#6ee7b7'}
          strokeWidth="1.8"
        />
        <text x="743" y="54" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#334155">
          손님 5명 응답 속도 (/ping)
        </text>
        <text
          x="743"
          y="88"
          textAnchor="middle"
          fontSize="24"
          fontWeight="900"
          fill={isBlocked ? '#dc2626' : '#059669'}
        >
          {avgPingMs !== null ? `${avgPingMs}ms` : '— ms'}
        </text>
        <text x="743" y="114" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#475569">
          {isBlocked ? '모두 함께 얼어붙음!' : isWorker ? '지연 없이 즉시 응답!' : '실행 대기 중'}
        </text>

        {/* Right Bottom: Worker Thread Offload Ring */}
        <line
          x1="558"
          y1="196"
          x2="632"
          y2="196"
          stroke={isWorker ? '#2563eb' : '#cbd5e1'}
          strokeWidth="2.5"
          strokeDasharray={isWorker ? '6 5' : '3 4'}
          className={isWorker ? 'svg-flow-pipe' : undefined}
          markerEnd="url(#el-arrow-blue)"
        />
        <rect
          x="642"
          y="146"
          width="202"
          height="108"
          rx="14"
          fill={isWorker ? '#eff6ff' : '#f8fafc'}
          stroke={isWorker ? '#3b82f6' : '#cbd5e1'}
          strokeWidth={isWorker ? 2 : 1.5}
          strokeDasharray={!isWorker ? '4 4' : undefined}
        />
        <text x="743" y="170" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={isWorker ? '#1d4ed8' : '#64748b'}>
          🧵 Worker Thread (보조 주방)
        </text>
        <g transform="translate(682, 212)">
          <circle r="22" fill="none" stroke={isWorker ? '#bfdbfe' : '#e2e8f0'} strokeWidth="6" />
          <circle
            r="22"
            fill="none"
            stroke={isWorker ? '#2563eb' : '#94a3b8'}
            strokeWidth="6"
            strokeDasharray="45 30"
            className={isWorker ? 'svg-spin-ring' : undefined}
          />
        </g>
        <text x="768" y="206" textAnchor="middle" fontSize="11" fontWeight="800" fill={isWorker ? '#1e3a8a' : '#64748b'}>
          {isWorker ? `병렬 CPU 연산` : '미사용 (대기)'}
        </text>
        <text x="768" y="224" textAnchor="middle" fontSize="10" fontWeight="600" fill="#475569">
          {isWorker ? `${heavyMs ?? 600}ms 독립 실행` : 'sync 모드에선 놀고 있음'}
        </text>
      </svg>
    </div>
  );
}
