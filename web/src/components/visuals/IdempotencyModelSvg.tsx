interface IdempotencyModelSvgProps {
  mode: 'idle' | 'naive' | 'idempotent';
  totalCharged: number;
  paymentCount: number;
}

export function IdempotencyModelSvg({
  mode,
  totalCharged,
  paymentCount,
}: IdempotencyModelSvgProps) {
  const isNaive = mode === 'naive';
  const isIdem = mode === 'idempotent';

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>🎫 결제 3번 재시도 시 이중결제 참사 vs Idempotency-Key 번호표 방어 모델</span>
        <span style={{ color: isNaive ? 'var(--err)' : isIdem ? 'var(--ok)' : 'var(--brand)' }}>
          현재 SQLite 실제 누적 결제: {paymentCount}건 · 총 {totalCharged.toLocaleString()}원
        </span>
      </div>

      <svg
        viewBox="0 0 860 228"
        className="visual-model-svg"
        role="img"
        aria-label="멱등키 없을 때의 3중 결제와 Idempotency-Key로 1회만 결제하는 구조 비교"
      >
        <defs>
          <marker id="id-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
          <marker id="id-err" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626" />
          </marker>
          <marker id="id-warn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
          </marker>
        </defs>

        {/* Left: Naive Duplicate Charge */}
        <rect
          x="12"
          y="14"
          width="404"
          height="200"
          rx="14"
          fill={isNaive ? '#fef2f2' : '#ffffff'}
          stroke={isNaive ? '#dc2626' : '#e2e8f0'}
          strokeWidth={isNaive ? 2.2 : 1.5}
        />
        <text x="28" y="38" fontSize="12" fontWeight="800" fill="#991b1b">
          💥 멱등키 없음 (/pay/naive × 3회 재시도)
        </text>
        {[0, 1, 2].map((i) => {
          const y = 74 + i * 44;
          return (
            <g key={i}>
              <rect x="26" y={y - 12} width="102" height="26" rx="7" fill="#fee2e2" stroke="#fca5a5" />
              <text x="77" y={y + 4} textAnchor="middle" fontSize="10" fontWeight="800" fill="#991b1b">
                시도 #{i + 1} (50,000)
              </text>
              <line x1="128" y1={y + 1} x2="254" y2={y + 1} stroke="#dc2626" strokeWidth="2.2" className={isNaive ? 'svg-flow-pipe' : undefined} markerEnd="url(#id-err)" />
              <rect x="260" y={y - 12} width="140" height="26" rx="7" fill="#dc2626" />
              <text x="330" y={y + 4} textAnchor="middle" fontSize="10" fontWeight="800" fill="#ffffff">
                DB INSERT #{i + 1} (+5만)
              </text>
            </g>
          );
        })}
        <text x="214" y="200" textAnchor="middle" fontSize="11" fontWeight="900" fill="#dc2626">
          ❌ 결과: 똑같은 결제가 3번 청구됨 = 150,000원!
        </text>

        {/* Right: Idempotency-Key Gate */}
        <rect
          x="434"
          y="14"
          width="414"
          height="200"
          rx="14"
          fill={isIdem ? '#ecfdf5' : '#ffffff'}
          stroke={isIdem ? '#059669' : '#e2e8f0'}
          strokeWidth={isIdem ? 2.2 : 1.5}
        />
        <text x="450" y="38" fontSize="12" fontWeight="800" fill="#065f46">
          🛡️ 같은 Idempotency-Key 번호표 (× 3회 동시 재시도)
        </text>

        {/* Key Gate */}
        <rect x="572" y="54" width="118" height="122" rx="12" fill="#1e293b" />
        <text x="631" y="84" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#38bdf8">
          🎫 번호표 검사
        </text>
        <text x="631" y="104" textAnchor="middle" fontSize="9.5" fill="#cbd5e1">
          In-Flight Map
        </text>
        <text x="631" y="122" textAnchor="middle" fontSize="9.5" fill="#cbd5e1">
          + PK Key 테이블
        </text>
        <rect x="584" y="138" width="94" height="24" rx="6" fill="#064e3b" />
        <text x="631" y="154" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#6ee7b7">
          1회만 DB 통과!
        </text>

        {/* Attempt 1 -> Passes to DB */}
        <rect x="448" y="60" width="94" height="26" rx="7" fill="#ecfdf5" stroke="#6ee7b7" />
        <text x="495" y="77" textAnchor="middle" fontSize="10" fontWeight="800" fill="#065f46">시도 #1 (최초)</text>
        <line x1="542" y1="73" x2="570" y2="73" stroke="#10b981" strokeWidth="2.2" className={isIdem ? 'svg-flow-pipe' : undefined} markerEnd="url(#id-ok)" />
        <line x1="690" y1="73" x2="720" y2="73" stroke="#10b981" strokeWidth="2.5" className={isIdem ? 'svg-flow-pipe' : undefined} markerEnd="url(#id-ok)" />
        <rect x="726" y="54" width="108" height="44" rx="8" fill="#059669" />
        <text x="780" y="74" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#ffffff">DB 1건 저장</text>
        <text x="780" y="89" textAnchor="middle" fontSize="9.5" fill="#d1fae5">201 Created</text>

        {/* Attempt 2 & 3 -> Replayed */}
        {[1, 2].map((i) => {
          const y = 114 + (i - 1) * 40;
          return (
            <g key={i}>
              <rect x="448" y={y - 12} width="94" height="26" rx="7" fill="#fffbeb" stroke="#fcd34d" />
              <text x="495" y={y + 4} textAnchor="middle" fontSize="10" fontWeight="800" fill="#92400e">
                시도 #{i + 1} (재시도)
              </text>
              <line x1="542" y1={y + 1} x2="570" y2={y + 1} stroke="#d97706" strokeWidth="2" className={isIdem ? 'svg-flow-pipe' : undefined} markerEnd="url(#id-warn)" />
              <line x1="690" y1={y + 1} x2="720" y2={y + 1} stroke="#d97706" strokeWidth="2" strokeDasharray="4 3" markerEnd="url(#id-warn)" />
              <rect x="726" y={y - 12} width="108" height="26" rx="7" fill="#fef3c7" stroke="#f59e0b" />
              <text x="780" y={y + 4} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#92400e">
                ♻️ 200 Replayed
              </text>
            </g>
          );
        })}

        <text x="641" y="200" textAnchor="middle" fontSize="11" fontWeight="900" fill="#059669">
          ✅ 결과: 실제 청구 정확히 1건 = 50,000원!
        </text>
      </svg>
    </div>
  );
}
