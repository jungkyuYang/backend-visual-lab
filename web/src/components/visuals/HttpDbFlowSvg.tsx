import type { TraceStep } from '../../stages/stage0/PipelineVisualizer';

interface HttpDbFlowSvgProps {
  steps: TraceStep[] | null;
  statusCode: number | null;
  sqlExecuted: boolean;
  rowCount: number;
}

export function HttpDbFlowSvg({ steps, statusCode, sqlExecuted, rowCount }: HttpDbFlowSvgProps) {
  const stepMap = new Map((steps ?? []).map((s) => [s.id, s]));
  const sClient = stepMap.get('client')?.status ?? 'idle';
  const sServer = stepMap.get('server')?.status ?? 'idle';
  const sDb = stepMap.get('database')?.status ?? 'idle';
  const sRes = stepMap.get('response')?.status ?? 'idle';

  const isErr = statusCode !== null && statusCode >= 400;
  const colorOf = (st: string) =>
    st === 'ok'
      ? { bg: '#ecfdf5', bd: '#10b981', tx: '#065f46' }
      : st === 'error'
        ? { bg: '#fef2f2', bd: '#dc2626', tx: '#991b1b' }
        : st === 'skipped'
          ? { bg: '#f8fafc', bd: '#cbd5e1', tx: '#94a3b8' }
          : { bg: '#ffffff', bd: '#cbd5e1', tx: '#334155' };

  const c1 = colorOf(sClient);
  const c2 = colorOf(sServer);
  const c3 = colorOf(sDb);
  const c4 = colorOf(sRes);

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>🍽️ 식당 주문 비유 ↔ 실제 HTTP·Node.js·SQLite 왕복 모델</span>
        <span style={{ color: isErr ? 'var(--err)' : 'var(--ok)' }}>
          {statusCode ? `최근 응답: HTTP ${statusCode} · 장부 ${rowCount}행` : '실제 서버(:4000) 연결됨'}
        </span>
      </div>

      <svg
        viewBox="0 0 860 198"
        className="visual-model-svg"
        role="img"
        aria-label="브라우저에서 Node.js 서버와 SQLite DB를 거쳐 JSON 응답이 돌아오는 왕복 모델"
      >
        <defs>
          <marker id="s0-ok" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
          <marker id="s0-err" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626" />
          </marker>
          <marker id="s0-dim" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#cbd5e1" />
          </marker>
        </defs>

        {/* Node 1: Browser */}
        <rect x="16" y="34" width="168" height="106" rx="14" fill={c1.bg} stroke={c1.bd} strokeWidth="2" />
        <text x="100" y="64" textAnchor="middle" fontSize="13" fontWeight="800" fill={c1.tx}>🖥️ 브라우저 (:5173)</text>
        <text x="100" y="84" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#475569">손님 (Client)</text>
        <text x="100" y="106" textAnchor="middle" fontSize="10" fill="#64748b">fetch() 주문서 발송</text>

        {/* Pipe 1 -> 2 */}
        <line x1="184" y1="74" x2="256" y2="74" stroke="#10b981" strokeWidth="2.8" className="svg-flow-pipe" markerEnd="url(#s0-ok)" />
        <text x="220" y="64" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#059669">HTTP 요청</text>

        {/* Node 2: Node Server */}
        <rect x="262" y="34" width="192" height="106" rx="14" fill={c2.bg} stroke={c2.bd} strokeWidth="2" />
        <text x="358" y="64" textAnchor="middle" fontSize="13" fontWeight="800" fill={c2.tx}>👨‍🍳 Node 서버 (:4000)</text>
        <text x="358" y="84" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#475569">주방 · 입력 검증 문지기</text>
        <text x="358" y="106" textAnchor="middle" fontSize="10" fill={sServer === 'error' ? '#dc2626' : '#64748b'}>
          {sServer === 'error' ? '❌ 검증 탈락 (DB 보호!)' : '✅ 라우팅 & 스키마 통과'}
        </text>

        {/* Pipe 2 -> 3 */}
        <line
          x1="454"
          y1="74"
          x2="526"
          y2="74"
          stroke={sqlExecuted ? '#10b981' : '#cbd5e1'}
          strokeWidth={sqlExecuted ? 2.8 : 2}
          strokeDasharray={sqlExecuted ? undefined : '4 4'}
          className={sqlExecuted ? 'svg-flow-pipe' : undefined}
          markerEnd={sqlExecuted ? 'url(#s0-ok)' : 'url(#s0-dim)'}
        />
        <text x="490" y="64" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={sqlExecuted ? '#059669' : '#94a3b8'}>
          {sqlExecuted ? 'SQL 실행' : '차단됨'}
        </text>

        {/* Node 3: SQLite Cylinder */}
        <g transform="translate(532, 30)">
          <path
            d="M 8 22 L 8 98 C 8 112 160 112 160 98 L 160 22 Z"
            fill={c3.bg}
            stroke={c3.bd}
            strokeWidth="2"
            strokeDasharray={sDb === 'skipped' ? '4 3' : undefined}
          />
          <ellipse cx="84" cy="22" rx="76" ry="15" fill={c3.bg} stroke={c3.bd} strokeWidth="2" />
          <text x="84" y="62" textAnchor="middle" fontSize="13" fontWeight="800" fill={c3.tx}>🗄️ SQLite DB</text>
          <text x="84" y="80" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#475569">
            영구 장부 ({rowCount}행)
          </text>
          <text x="84" y="96" textAnchor="middle" fontSize="9.5" fill="#64748b">
            {sDb === 'skipped' ? '접근 안 함' : 'Parameterized ?'}
          </text>
        </g>

        {/* Node 4: Response Badge */}
        <rect x="724" y="42" width="120" height="90" rx="14" fill={c4.bg} stroke={c4.bd} strokeWidth="2" />
        <text x="784" y="74" textAnchor="middle" fontSize="20" fontWeight="900" fill={c4.tx}>
          {statusCode ?? 200}
        </text>
        <text x="784" y="96" textAnchor="middle" fontSize="10.5" fontWeight="800" fill={c4.tx}>
          {isErr ? '오류 JSON 반환' : 'JSON 응답 성공'}
        </text>
        <text x="784" y="114" textAnchor="middle" fontSize="9.5" fill="#64748b">HTTP Response</text>

        {/* Return Arc back to Browser */}
        <path
          d={
            sqlExecuted
              ? 'M 784 134 Q 440 190 100 144'
              : 'M 358 142 Q 228 186 100 144'
          }
          fill="none"
          stroke={isErr ? '#dc2626' : '#2563eb'}
          strokeWidth="2.4"
          className="svg-flow-pipe"
          markerEnd={isErr ? 'url(#s0-err)' : 'url(#s0-ok)'}
        />
        <text
          x={sqlExecuted ? 440 : 228}
          y="184"
          textAnchor="middle"
          fontSize="10"
          fontWeight="800"
          fill={isErr ? '#dc2626' : '#1d4ed8'}
        >
          {isErr ? `↩ HTTP ${statusCode} 오류 응답이 브라우저로 돌아옴` : `↩ HTTP ${statusCode ?? 200} JSON + 최신 장부 스냅샷 반환`}
        </text>
      </svg>
    </div>
  );
}
