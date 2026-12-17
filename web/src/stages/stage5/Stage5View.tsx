import { useEffect, useState } from 'react';
import {
  BookOpen,
  CreditCard,
  Fingerprint,
  Repeat,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

import { StageAnatomy, type AnatomyItem } from '../../components/StageAnatomy';
import { IdempotencyModelSvg } from '../../components/visuals/IdempotencyModelSvg';

interface PaymentRow {
  id: number;
  order_name: string;
  amount: number;
  idempotency_key: string | null;
  created_at: string;
}

interface RetryAttemptResult {
  attempt: number;
  status: number;
  replayed: boolean;
  paymentId: number | null;
  amount: number | null;
  detail: string;
}

interface PaymentExperimentResult {
  mode: 'naive' | 'idempotent';
  idempotencyKey: string | null;
  attempts: RetryAttemptResult[];
  totalRowsInDb: number;
  totalCharged: number;
}

const STAGE5_CODE_LINES: string[] = [
  "// ❌ 1. 멱등키 없는 결제 API: 재시도 3번 = 결제 INSERT 3번 (150,000원 이중 결제!)",
  "router.post('/pay/naive', async (c) => {",
  "  await sleep(25); // PG사 승인 대기 중 사용자가 버튼 연타!",
  "  db.prepare('INSERT INTO stage5_payments (order_name, amount) VALUES (?, ?)').run(name, 50000);",
  "  return c.json({ ok: true, replayed: false }, 201);",
  "});",
  "",
  "// 🛡️ 2. Idempotency-Key 기반 결제 API: 같은 키면 저장된 영수증만 재전송(Replay)",
  "router.post('/pay/idempotent', async (c) => {",
  "  const key = c.req.header('Idempotency-Key');",
  "  const cached = findStoredResponse(key); // 이미 처리 완료된 키인가?",
  "  if (cached) return c.json({ ...cached, replayed: true }, 200);",
  "",
  "  if (inFlight.has(key)) { // 방금 처리 중인 동시 재시도라면 합류!",
  "    const res = await inFlight.get(key);",
  "    return c.json({ ...res.body, replayed: true }, 200);",
  "  }",
  "",
  "  // 최초 1회만 트랜잭션으로 결제 기록 + 멱등키 영수증 동시 저장 → 201 Created",
  "  db.exec('BEGIN IMMEDIATE');",
  "  INSERT INTO stage5_payments ...;",
  "  INSERT INTO stage5_idempotency_keys (key, status_code, response_json) VALUES (...);",
  "  db.exec('COMMIT');",
  "  return c.json({ ok: true, replayed: false, payment }, 201);",
  "});",
];

const STAGE5_ANATOMY: AnatomyItem[] = [
  {
    id: 'naive-double-charge',
    tag: '중복 결제 참사 (Non-Idempotent POST)',
    title: '네트워크 타임아웃으로 3번 재시도하면 서버는 새 주문 3개로 착각한다',
    explanation:
      'POST 요청은 기본적으로 멱등하지 않습니다. 클라이언트가 응답을 못 받아 3번 재전송하면 서버는 구분표가 없어 50,000원을 3번 승인해 150,000원을 청구합니다.',
    highlightLines: [1, 2, 3, 4, 5, 6],
  },
  {
    id: 'idempotency-check',
    tag: '이미 처리된 번호표 확인 (Replay → 200 OK)',
    title: '같은 Idempotency-Key가 또 오면 새로 결제하지 않고 기존 영수증을 돌려준다',
    explanation:
      'Stripe·토스페이먼츠 같은 실무 결제 API는 헤더로 고유 키(Idempotency-Key)를 받습니다. 이미 DB에 기록된 키라면 결제를 다시 실행하지 않고 저장된 결과를 200 OK (replayed: true)로 반환합니다.',
    highlightLines: [8, 9, 10, 11, 12],
  },
  {
    id: 'in-flight-coalesce',
    tag: '동시 연타 합치기 (In-Flight Coalescing)',
    title: '첫 결제가 끝나기도 전에 0.01초 뒤 들어온 2·3번째 클릭도 1건으로 합친다',
    explanation:
      'DB에 커밋되기 전에 동시에 도착한 요청들은 inFlight Map에서 첫 번째 Promise가 끝나길 기다렸다가 같은 결제 영수증을 받아갑니다.',
    highlightLines: [14, 15, 16, 17],
  },
  {
    id: 'atomic-record',
    tag: '결제와 번호표를 한 트랜잭션에 저장 (201 Created)',
    title: '결제 행과 멱등키 영수증을 하나의 트랜잭션으로 묶어 유실을 막는다',
    explanation:
      '결제만 되고 멱등키 저장이 실패하면 재시도 시 이중 결제가 됩니다. 두 INSERT를 하나의 BEGIN IMMEDIATE 트랜잭션으로 묶어 원자성을 보장합니다.',
    highlightLines: [19, 20, 21, 22, 23, 24, 25],
  },
];

const STAGE5_CHECKPOINTS = [
  {
    title: '프론트엔드에서 결제 버튼을 disabled 처리하면 백엔드 멱등키는 안 만들어도 되나요?',
    body: '절대 안 됩니다! 지하철에서 네트워크가 끊겨 클라이언트 타임아웃이 나거나, 모바일 앱·HTTP 라이브러리가 자동 재시도(Retry)하거나, 악의적 사용자가 curl로 재전송하면 버튼 비활성화는 아무 소용이 없습니다.',
  },
  {
    title: 'Idempotency-Key는 서버가 생성하나요, 클라이언트가 생성하나요?',
    body: '반드시 클라이언트(또는 주문서 생성 시점)가 결제 시도 1건당 고유 UUID를 생성해 보내야 합니다. 서버가 매 요청마다 새 키를 만들면 재시도 요청인지 새 요청인지 구분할 수 없습니다.',
  },
  {
    title: '같은 Idempotency-Key로 금액(amount)만 다르게 보내면 어떻게 해야 하나요?',
    body: '실무(예: Stripe)에서는 요청 본문의 해시(payload fingerprint)도 함께 저장해두고, 같은 키인데 금액이나 상품이 다르면 422 Unprocessable Entity로 차단해 실수를 방지합니다.',
  },
];

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function parsePayments(raw: unknown): PaymentRow[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const r = asRecord(item);
    return {
      id: Number(r.id ?? 0),
      order_name: String(r.order_name ?? ''),
      amount: Number(r.amount ?? 0),
      idempotency_key: r.idempotency_key === null || r.idempotency_key === undefined ? null : String(r.idempotency_key),
      created_at: String(r.created_at ?? ''),
    };
  });
}

export function Stage5View() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [totalCharged, setTotalCharged] = useState<number>(0);
  const [experiment, setExperiment] = useState<PaymentExperimentResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/stage5/payments');
        const obj = asRecord(await res.json());
        if (cancelled) return;
        setPayments(parsePayments(obj.payments));
        setTotalCharged(typeof obj.totalCharged === 'number' ? obj.totalCharged : 0);
        setServerError(null);
      } catch {
        if (cancelled) return;
        setServerError(
          '백엔드 서버(http://localhost:4000)에 연결할 수 없습니다. npm run dev 실행 상태를 확인해주세요.',
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleReset = async () => {
    setBusy(true);
    setServerError(null);
    try {
      const res = await fetch('/api/stage5/reset', { method: 'POST' });
      const obj = asRecord(await res.json());
      setPayments(parsePayments(obj.payments));
      setTotalCharged(typeof obj.totalCharged === 'number' ? obj.totalCharged : 0);
      setExperiment(null);
    } catch {
      setServerError('결제 테이블 초기화에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const runRetryScenario = async (mode: 'naive' | 'idempotent') => {
    setBusy(true);
    setServerError(null);

    const idemKey =
      mode === 'idempotent' ? `idem_charge_${Date.now().toString(36)}` : null;

    try {
      // 명확한 대조를 위해 테이블을 비우고 50,000원 3연타 시나리오 실행
      await fetch('/api/stage5/reset', { method: 'POST' });

      const attempts = await Promise.all(
        [1, 2, 3].map(async (attempt): Promise<RetryAttemptResult> => {
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (idemKey) {
            headers['Idempotency-Key'] = idemKey;
          }

          const url = mode === 'naive' ? '/api/stage5/pay/naive' : '/api/stage5/pay/idempotent';
          const res = await fetch(url, {
            method: 'POST',
            headers,
            body: JSON.stringify({ orderName: '환전 카드 충전', amount: 50000 }),
          });
          const obj = asRecord(await res.json());
          const paymentObj = asRecord(obj.payment);
          const replayed = Boolean(obj.replayed);
          const paymentId = typeof paymentObj.id === 'number' ? paymentObj.id : null;
          const amount = typeof paymentObj.amount === 'number' ? paymentObj.amount : null;

          return {
            attempt,
            status: res.status,
            replayed,
            paymentId,
            amount,
            detail:
              res.status === 201
                ? `201 Created — 실제 결제 #${paymentId ?? '?'} 승인 완료 (${(amount ?? 50000).toLocaleString()}원)`
                : replayed
                  ? `200 OK (replayed: true) — 중복 차단! 기존 결제 #${paymentId ?? '?'} 영수증 재전송`
                  : `HTTP ${res.status}`,
          };
        }),
      );

      const latestRes = await fetch('/api/stage5/payments');
      const latestObj = asRecord(await latestRes.json());
      const latestRows = parsePayments(latestObj.payments);
      const latestTotal = typeof latestObj.totalCharged === 'number' ? latestObj.totalCharged : 0;

      setPayments(latestRows);
      setTotalCharged(latestTotal);
      setExperiment({
        mode,
        idempotencyKey: idemKey,
        attempts,
        totalRowsInDb: latestRows.length,
        totalCharged: latestTotal,
      });
    } catch {
      setServerError('결제 재시도 실험 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const isDuplicateDisaster = totalCharged > 50000;

  return (
    <div>
      <header className="hero">
        <div className="hero-kicker">
          <Sparkles size={14} /> STAGE 5 · 중복 결제를 막는 멱등성 — 엘리베이터 버튼 & 주문 번호표
        </div>
        <h1>결제 버튼을 3번 연타했는데 왜 1번만 결제되어야 할까?</h1>
        <p>
          지하철에서 결제 버튼을 눌렀는데 응답이 늦어 사용자가 <strong>3번 연타(또는 앱 자동 재시도)</strong>한
          상황입니다. <code>Idempotency-Key</code>가 없을 때 벌어지는 <strong>150,000원 이중 결제 참사</strong>와,
          같은 멱등키로 딱 <strong>1건(50,000원)</strong>만 결제하고 나머지는 저장된 영수증을 돌려주는
          원리를 실제 SQLite 결제 테이블로 확인하세요.
        </p>
      </header>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 1 · 초등학생 1분 비유</div>
            <h2 className="section-title">멱등성(Idempotency)은 "엘리베이터 버튼과 주문 번호표"입니다</h2>
          </div>
        </div>
        <div className="metaphor-grid">
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Repeat size={18} />
            </div>
            <div className="metaphor-role">Network Timeout & Retry</div>
            <h3>응답이 늦어 3번 연타한 손님</h3>
            <p>
              손님은 결제가 됐는지 몰라서 50,000원 결제 요청을 3번 보냈습니다. 분산 네트워크에서는
              일상처럼 일어나는 일입니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <ShieldAlert size={18} />
            </div>
            <div className="metaphor-role">Naive POST · 비멱등 결제</div>
            <h3>번호표 없이 주문 받기</h3>
            <p>
              같은 주문인지 구분할 수 없어 3번 다 새로 결제합니다. 실제 DB에 3행 = 150,000원이
              청구되는 대참사가 벌어집니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Fingerprint size={18} />
            </div>
            <div className="metaphor-role">Idempotency-Key · 멱등키</div>
            <h3>요청에 붙이는 고유 번호표</h3>
            <p>
              결제 시도 1건마다 고유 UUID 키를 헤더에 실어 보냅니다. 엘리베이터 버튼을 10번 눌러도
              1대만 오는 것과 같습니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <CreditCard size={18} />
            </div>
            <div className="metaphor-role">201 Created vs 200 Replay</div>
            <h3>1번만 결제, 나머지는 영수증 복사</h3>
            <p>
              최초 1건만 <code>201 Created</code>로 실제 결제하고, 2·3번째 재시도에는 저장해둔
              영수증을 <code>200 OK (replayed: true)</code>로 돌려줍니다.
            </p>
          </div>
        </div>
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 2 · 직접 눌러서 고장 내보기 (Real SQLite Payments + Idempotency)</div>
            <h2 className="section-title">시나리오: "네트워크가 느려서 50,000원 결제를 3번 연타/재시도함!"</h2>
            <p className="section-subtitle">
              두 버튼을 번갈아 눌러 실제 SQLite <code>stage5_payments</code> 테이블의 행 개수와 총
              청구 금액을 직접 확인해보세요.
            </p>
          </div>
          <button type="button" className="btn sm" disabled={busy} onClick={() => void handleReset()}>
            <RotateCcw size={13} /> 결제 장부 초기화
          </button>
        </div>

        {serverError && <div className="server-offline">{serverError}</div>}

        <IdempotencyModelSvg
          mode={experiment?.mode ?? 'idle'}
          totalCharged={totalCharged}
          paymentCount={payments.length}
        />

        <div className="preset-row">
          <button
            type="button"
            className="btn danger"
            disabled={busy}
            onClick={() => void runRetryScenario('naive')}
          >
            💥 멱등키 없이 50,000원 3번 재시도 (/pay/naive)
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() => void runRetryScenario('idempotent')}
          >
            <ShieldCheck size={14} /> 🛡️ 같은 Idempotency-Key로 50,000원 3번 동시 재시도 (/pay/idempotent)
          </button>
        </div>

        {experiment && (
          <div className={`status-banner ${isDuplicateDisaster ? 'error' : 'ok'}`}>
            <span>
              {isDuplicateDisaster
                ? `🚨 이중 결제 참사 발생! 50,000원 1건만 결제하려 했는데 DB에 ${experiment.totalRowsInDb}건이 들어가 총 ${experiment.totalCharged.toLocaleString()}원이 청구되었습니다!`
                : `🛡️ 멱등성 완벽 방어! 3번 동시 재시도가 들어왔지만 실제 결제는 정확히 ${experiment.totalRowsInDb}건(${experiment.totalCharged.toLocaleString()}원)만 기록되었습니다!`}
            </span>
            <span>
              {experiment.idempotencyKey ? `Key: ${experiment.idempotencyKey}` : 'Idempotency-Key 없음'}
            </span>
          </div>
        )}

        <div className="inspector-grid">
          <div className="table-panel">
            <div className="table-header">
              <span>3번 동시 요청 응답 상세</span>
              <span style={{ color: 'var(--ink-muted)' }}>Promise.all × 3</span>
            </div>
            <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {!experiment ? (
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--ink-muted)' }}>
                  위 시나리오 버튼을 눌러 3번 동시 재시도 결과를 확인해보세요.
                </p>
              ) : (
                experiment.attempts.map((a) => {
                  const isReplay = a.replayed;
                  const bg =
                    experiment.mode === 'naive'
                      ? 'var(--err-soft)'
                      : isReplay
                        ? 'var(--brand-soft)'
                        : 'var(--ok-soft)';
                  const border =
                    experiment.mode === 'naive'
                      ? 'var(--err-border)'
                      : isReplay
                        ? 'var(--brand-border)'
                        : 'var(--ok-border)';
                  return (
                    <div
                      key={a.attempt}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        background: bg,
                        border: `1px solid ${border}`,
                        fontSize: '12.5px',
                      }}
                    >
                      <div style={{ fontWeight: 800, marginBottom: '2px' }}>
                        재시도 #{a.attempt} · HTTP {a.status}{' '}
                        {isReplay ? '(X-Idempotency-Replayed: true)' : ''}
                      </div>
                      <div style={{ color: 'var(--ink-sub)' }}>{a.detail}</div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="table-panel">
            <div className="table-header">
              <span>실제 SQLite 테이블: stage5_payments ({payments.length}행)</span>
              <span
                style={{
                  fontWeight: 800,
                  color: isDuplicateDisaster ? 'var(--err)' : 'var(--ok)',
                }}
              >
                총 청구액: {totalCharged.toLocaleString()}원
              </span>
            </div>
            <table className="db-table">
              <thead>
                <tr>
                  <th>id</th>
                  <th>주문명</th>
                  <th>금액</th>
                  <th>Idempotency-Key</th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                      결제 내역이 비어 있습니다.
                    </td>
                  </tr>
                ) : (
                  payments.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <code>#{row.id}</code>
                      </td>
                      <td>{row.order_name}</td>
                      <td style={{ fontWeight: 700 }}>{row.amount.toLocaleString()}원</td>
                      <td>
                        <code style={{ fontSize: '11.5px', color: 'var(--ink-sub)' }}>
                          {row.idempotency_key ?? '(없음)'}
                        </code>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 3 · 비유 ↔ 실제 코드 1:1 해부</div>
            <h2 className="section-title">왼쪽 비유 카드를 누르면 해당하는 백엔드 코드가 빛납니다</h2>
          </div>
        </div>
        <StageAnatomy
          items={STAGE5_ANATOMY}
          codeLines={STAGE5_CODE_LINES}
          ariaLabel="Stage 5 Idempotency-Key 결제 보호 코드 해부"
        />
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">
              <BookOpen size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              Step 4 · 시니어 체크포인트 (면접 단골 질문)
            </div>
            <h2 className="section-title">Stage 5에서 꼭 짚고 넘어가야 할 3가지 왜(Why)?</h2>
          </div>
        </div>
        <div className="checkpoint-grid">
          {STAGE5_CHECKPOINTS.map((cp) => (
            <div key={cp.title} className="checkpoint-card">
              <h4>{cp.title}</h4>
              <p>{cp.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
