export interface OrderRow {
  id: number;
  menu: string;
  quantity: number;
  customer: string;
  created_at: string;
}

export interface SqlExecutionLog {
  sql: string;
  params: ReadonlyArray<string | number>;
  durationMs: number;
  affectedRows: number;
}

export interface TraceStep {
  id: 'client' | 'server' | 'database' | 'response';
  label: string;
  metaphor: string;
  status: 'ok' | 'error' | 'skipped';
  detail: string;
}

export interface RequestTrace {
  requestId: string;
  timestamp: string;
  method: string;
  path: string;
  statusCode: number;
  statusText: string;
  totalDurationMs: number;
  rawRequest: string;
  sqlLog: SqlExecutionLog | null;
  steps: TraceStep[];
  tableSnapshot: OrderRow[];
}

interface PipelineVisualizerProps {
  trace: RequestTrace | null;
  orders: OrderRow[];
  busy: boolean;
  onInspectOrder: (id: number) => void;
  onDeleteOrder: (id: number) => void;
}

export function PipelineVisualizer({
  trace,
  orders,
  busy,
  onInspectOrder,
  onDeleteOrder,
}: PipelineVisualizerProps) {
  const isOk = trace ? trace.statusCode < 400 : true;

  return (
    <div>
      {trace && (
        <div className={`status-banner ${isOk ? 'ok' : 'error'}`}>
          <span>{trace.statusText}</span>
          <span>
            {trace.method} {trace.path} · {trace.totalDurationMs}ms
          </span>
        </div>
      )}

      {trace && (
        <div className="pipeline" role="region" aria-label="실시간 요청 파이프라인">
          {trace.steps.map((step) => (
            <div key={step.id} className={`pipe-node ${step.status}`}>
              <div className="pipe-label">{step.label}</div>
              <p className="pipe-metaphor">{step.metaphor}</p>
              <div className="pipe-detail">{step.detail}</div>
            </div>
          ))}
        </div>
      )}

      <div className="inspector-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="code-panel">
            <div className="code-panel-title">
              <span>실제 HTTP 요청 원문 (주문서)</span>
              <span>{trace ? trace.requestId : '대기 중'}</span>
            </div>
            <pre>{trace ? trace.rawRequest : '위 실험 버튼을 눌러 실제 요청을 보내보세요.'}</pre>
          </div>

          <div className="code-panel">
            <div className="code-panel-title">
              <span>실제 SQLite 실행 쿼리 (장부 기록)</span>
              <span>{trace?.sqlLog ? `${trace.sqlLog.durationMs}ms` : '미실행'}</span>
            </div>
            <pre>
              {trace?.sqlLog
                ? `${trace.sqlLog.sql}\n-- params: ${JSON.stringify(trace.sqlLog.params)}\n-- affected/returned rows: ${trace.sqlLog.affectedRows}`
                : '이번 요청에서는 서버 검증 단계에서 차단되어 SQL이 실행되지 않았습니다.'}
            </pre>
          </div>
        </div>

        <div className="table-panel">
          <div className="table-header">
            <span>실제 SQLite 테이블: orders ({orders.length}행)</span>
            <span style={{ fontWeight: 500, color: 'var(--ink-muted)' }}>server/data/lab.db</span>
          </div>
          <table className="db-table">
            <thead>
              <tr>
                <th>id</th>
                <th>menu</th>
                <th>qty</th>
                <th>customer</th>
                <th>동작</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                    장부가 비어 있습니다. 새 주문을 넣어보세요.
                  </td>
                </tr>
              ) : (
                orders.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <code>#{row.id}</code>
                    </td>
                    <td>{row.menu}</td>
                    <td>{row.quantity}</td>
                    <td>{row.customer}</td>
                    <td style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn sm"
                        disabled={busy}
                        onClick={() => onInspectOrder(row.id)}
                      >
                        GET
                      </button>
                      <button
                        type="button"
                        className="btn sm danger"
                        disabled={busy}
                        onClick={() => onDeleteOrder(row.id)}
                      >
                        DELETE
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
