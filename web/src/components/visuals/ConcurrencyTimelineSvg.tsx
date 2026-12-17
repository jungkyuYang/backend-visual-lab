interface ConcurrencyTimelineSvgProps {
  mode: 'naive' | 'optimistic' | 'atomic' | null;
  balance: number;
  successCount: number;
  rejectedCount: number;
  totalDispensed: number;
}

export function ConcurrencyTimelineSvg({
  mode,
  balance,
  successCount,
  rejectedCount,
  totalDispensed,
}: ConcurrencyTimelineSvgProps) {
  const gaugePct = Math.max(0, Math.min(100, (balance / 10000) * 100));
  const isLostUpdate = mode === 'naive' && totalDispensed > 10000;
  const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>⏱️ 동시 출금 10건 시퀀스 타임라인 & 계좌 금고 정합성 모델</span>
        <span style={{ color: isLostUpdate ? 'var(--err)' : mode === 'atomic' ? 'var(--ok)' : 'var(--brand)' }}>
          {mode === 'naive'
            ? `💥 Lost Update! 10,000원 계좌에서 ${totalDispensed.toLocaleString()}원 출금됨 (잔액 ${balance.toLocaleString()}원)`
            : mode === 'optimistic'
              ? `🟡 낙관적 락: Version 충돌 ${rejectedCount}건 차단 · 실제 출금 ${totalDispensed.toLocaleString()}원`
              : mode === 'atomic'
                ? `🛡️ 원자적 직렬화: 정확히 ${successCount}건 성공(10,000원) · ${rejectedCount}건 차단 · 잔액 0원`
                : '동시 출금 10건 버튼을 눌러 시간축(x축)에서 겹침 vs 직렬화 차이를 확인하세요'}
        </span>
      </div>

      <svg
        viewBox="0 0 860 288"
        className="visual-model-svg"
        role="img"
        aria-label="동시 출금 10건의 Lost Update와 트랜잭션 직렬화 타임라인 모델"
      >
        {/* Left: Vault Gauge */}
        <rect
          x="14"
          y="16"
          width="196"
          height="256"
          rx="14"
          fill={isLostUpdate ? '#fef2f2' : '#ffffff'}
          stroke={isLostUpdate ? '#dc2626' : '#cbd5e1'}
          strokeWidth="2"
        />
        <text x="112" y="42" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0f172a">
          🏦 계좌 금고 잔액
        </text>

        {/* Tank */}
        <rect x="64" y="58" width="96" height="126" rx="10" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1.5" />
        <rect
          x="66"
          y={58 + (124 * (100 - gaugePct)) / 100}
          width="92"
          height={(124 * gaugePct) / 100}
          rx="8"
          fill={isLostUpdate ? '#f87171' : '#3b82f6'}
          style={{ transition: 'all 0.35s ease' }}
        />
        <text x="112" y="128" textAnchor="middle" fontSize="14" fontWeight="900" fill="#0f172a">
          {balance.toLocaleString()}원
        </text>

        <text x="112" y="210" textAnchor="middle" fontSize="11" fontWeight="800" fill="#475569">
          실제 나간 현금: {totalDispensed.toLocaleString()}원
        </text>
        <text
          x="112"
          y="232"
          textAnchor="middle"
          fontSize="11"
          fontWeight="800"
          fill={isLostUpdate ? '#dc2626' : '#059669'}
        >
          {isLostUpdate
            ? '⚠️ 장부 불일치 (은행 손실!)'
            : mode
              ? '✅ 출금액 + 잔액 = 10,000원'
              : '초기 자금 10,000원'}
        </text>
        <text x="112" y="252" textAnchor="middle" fontSize="10" fill="#64748b">
          성공 {successCount}건 · 차단 {rejectedCount}건
        </text>

        {/* Right: Timeline Axis */}
        <rect x="224" y="16" width="622" height="256" rx="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
        <text x="242" y="38" fontSize="11.5" fontWeight="800" fill="#334155">
          시간축 (t →) · 동시 요청 10건(각 2,000원) 실행 패턴
        </text>
        <text x="830" y="38" textAnchor="end" fontSize="10.5" fontWeight="700" fill="#64748b">
          {mode === 'naive'
            ? '모두 같은 잔액(10,000원)을 동시 READ!'
            : mode === 'atomic'
              ? '🔒 락으로 1건씩 계단식 순차 실행'
              : mode === 'optimistic'
                ? 'Version v1 일치한 1등만 통과'
                : '대기 중'}
        </text>

        {/* Overlap Danger Zone for Naive */}
        {mode === 'naive' && (
          <g>
            <rect x="306" y="48" width="230" height="214" fill="#fef2f2" opacity="0.7" />
            <line x1="306" y1="48" x2="306" y2="262" stroke="#dc2626" strokeDasharray="4 3" />
            <line x1="536" y1="48" x2="536" y2="262" stroke="#dc2626" strokeDasharray="4 3" />
          </g>
        )}

        {/* 10 Request Rows */}
        {rows.map((reqNum, idx) => {
          const y = 54 + idx * 20.5;
          const isAtomic = mode === 'atomic';
          const isOptimistic = mode === 'optimistic';
          const isNaive = mode === 'naive';

          const barX = isAtomic ? 296 + idx * 46 : 306 + (idx % 3) * 6;
          const barW = isAtomic ? 42 : 226;
          const isOkRow = isNaive
            ? true
            : isAtomic
              ? idx < 5
              : isOptimistic
                ? idx === 0
                : false;

          const fill = !mode
            ? '#e2e8f0'
            : isNaive
              ? '#ef4444'
              : isOkRow
                ? '#10b981'
                : '#f59e0b';

          const label = !mode
            ? '대기'
            : isNaive
              ? 'READ 10k → 대기 → WRITE 8k (덮어쓰기!)'
              : isAtomic
                ? idx < 5
                  ? `🔒 -2k`
                  : '409'
                : idx === 0
                  ? 'v1→v2 성공 (8,000원)'
                  : 'v1 불일치 → 409 CONFLICT 차단';

          return (
            <g key={reqNum}>
              <text x="242" y={y + 12} fontSize="10" fontWeight="700" fill="#64748b">
                Req #{reqNum}
              </text>
              <rect
                x={barX}
                y={y + 1}
                width={barW}
                height="15"
                rx="4"
                fill={fill}
                opacity={!mode ? 0.6 : 0.92}
              />
              <text
                x={isAtomic ? barX + barW / 2 : barX + 8}
                y={y + 12}
                textAnchor={isAtomic ? 'middle' : 'start'}
                fontSize="9.5"
                fontWeight="800"
                fill={!mode ? '#64748b' : '#ffffff'}
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
