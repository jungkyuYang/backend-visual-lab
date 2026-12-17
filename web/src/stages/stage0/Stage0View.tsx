import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  ChefHat,
  Database,
  FileText,
  Monitor,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

import { CodeAnatomy } from './CodeAnatomy';
import { PipelineVisualizer, type OrderRow, type RequestTrace } from './PipelineVisualizer';
import { STAGE0_CHECKPOINTS } from './stage0-content';
import { HttpDbFlowSvg } from '../../components/visuals/HttpDbFlowSvg';

interface Stage0ApiResponse {
  ok: boolean;
  data?: unknown;
  error?: string;
  trace?: RequestTrace;
}

export function Stage0View() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [trace, setTrace] = useState<RequestTrace | null>(null);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [menu, setMenu] = useState('아이스 바닐라 라떼');
  const [quantity, setQuantity] = useState('1');
  const [customer, setCustomer] = useState('정규');

  const sendRequest = useCallback(async (url: string, init?: RequestInit) => {
    setBusy(true);
    setServerError(null);
    try {
      const res = await fetch(url, init);
      const json = (await res.json()) as Stage0ApiResponse;
      if (json.trace) {
        setTrace(json.trace);
        setOrders(json.trace.tableSnapshot);
      }
    } catch {
      setServerError(
        '백엔드 서버(http://localhost:4000)에 연결할 수 없습니다. 루트에서 npm run dev 로 서버와 웹을 함께 실행해주세요.',
      );
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/stage0/orders');
        const json = (await res.json()) as Stage0ApiResponse;
        if (cancelled) return;
        if (json.trace) {
          setTrace(json.trace);
          setOrders(json.trace.tableSnapshot);
        }
      } catch {
        if (cancelled) return;
        setServerError(
          '백엔드 서버(http://localhost:4000)에 연결할 수 없습니다. 루트에서 npm run dev 로 서버와 웹을 함께 실행해주세요.',
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmitOrder = (e: FormEvent) => {
    e.preventDefault();
    void sendRequest('/api/stage0/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        menu,
        quantity: Number(quantity),
        customer,
      }),
    });
  };

  return (
    <div>
      <header className="hero">
        <div className="hero-kicker">
          <Sparkles size={14} /> STAGE 0 · 입문 — 백엔드가 아예 처음이어도 10분 안에 끝내기
        </div>
        <h1>브라우저에서 버튼을 누르면 뒤에서 무슨 일이 벌어질까?</h1>
        <p>
          프론트엔드에서 <code>fetch()</code>를 호출하면 실제로 주문서(HTTP)가 Node.js 서버(:4000)를
          거쳐 진짜 SQLite 파일(DB)에 적히고 JSON으로 돌아옵니다. 아래 버튼을 눌러 모든 과정을
          눈으로 직접 확인해보세요.
        </p>
      </header>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 1 · 초등학생 1분 비유</div>
            <h2 className="section-title">백엔드는 "식당 주방과 장부"와 똑같습니다</h2>
          </div>
        </div>
        <div className="metaphor-grid">
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Monitor size={18} />
            </div>
            <div className="metaphor-role">Client · 브라우저</div>
            <h3>주문하는 손님</h3>
            <p>화면을 보고 버튼을 누릅니다. 하지만 주방 창고(DB)에 직접 들어갈 수는 없습니다.</p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <FileText size={18} />
            </div>
            <div className="metaphor-role">HTTP · Method + Path + JSON</div>
            <h3>표준 주문서</h3>
            <p>GET(보여줘), POST(새로 적어줘), DELETE(지워줘) 규칙에 맞춰 서버에 전달됩니다.</p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <ChefHat size={18} />
            </div>
            <div className="metaphor-role">Server · Node.js :4000</div>
            <h3>검수하고 처리하는 주방</h3>
            <p>주문서가 엉터리가 아닌지 검사(400)하고, 정상일 때만 창고(DB)에 기록합니다.</p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Database size={18} />
            </div>
            <div className="metaphor-role">Database · SQLite 파일</div>
            <h3>꺼져도 남는 영구 장부</h3>
            <p>서버 메모리는 끄면 사라지지만, DB 파일에 적어두면 재부팅해도 주문이 그대로 남습니다.</p>
          </div>
        </div>
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 2 · 직접 눌러서 고장 내보기 (Real Server + SQLite)</div>
            <h2 className="section-title">실제 백엔드에 요청을 쏴보고 상태코드와 SQL 확인하기</h2>
            <p className="section-subtitle">
              가짜 시뮬레이션이 아니라 실제 <code>localhost:4000</code> Node.js 서버와 SQLite DB가
              응답합니다.
            </p>
          </div>
          <button
            type="button"
            className="btn sm"
            disabled={busy}
            onClick={() => void sendRequest('/api/stage0/reset', { method: 'POST' })}
          >
            <RotateCcw size={13} /> 장부 초기화
          </button>
        </div>

        {serverError && <div className="server-offline">{serverError}</div>}

        <div className="preset-row">
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() =>
              void sendRequest('/api/stage0/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ menu: '말차 라떼', quantity: 2, customer: '정규' }),
              })
            }
          >
            ✅ 정상 주문 넣기 (POST → 201)
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => void sendRequest('/api/stage0/orders')}
          >
            📋 전체 장부 조회 (GET → 200)
          </button>
          <button
            type="button"
            className="btn danger"
            disabled={busy}
            onClick={() =>
              void sendRequest('/api/stage0/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ menu: '   ', quantity: -3, customer: '실수' }),
              })
            }
          >
            💥 엉터리 주문 쏘기 (POST → 400 차단)
          </button>
          <button
            type="button"
            className="btn warn"
            disabled={busy}
            onClick={() => void sendRequest('/api/stage0/orders/9999')}
          >
            🔍 없는 번호 #9999 조회 (GET → 404)
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() =>
              void sendRequest('/api/stage0/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  menu: "아메리카노'); DROP TABLE orders; --",
                  quantity: 1,
                  customer: '보안테스트',
                }),
              })
            }
          >
            <ShieldAlert size={14} /> SQL 인젝션 시도 (안전 방어 확인)
          </button>
        </div>

        <form className="order-form" onSubmit={handleSubmitOrder}>
          <div className="field">
            <label htmlFor="menu-input">메뉴 이름 (menu)</label>
            <input
              id="menu-input"
              value={menu}
              onChange={(e) => setMenu(e.target.value)}
              placeholder="예: 카페라떼"
            />
          </div>
          <div className="field">
            <label htmlFor="qty-input">수량 (1~20)</label>
            <input
              id="qty-input"
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="customer-input">손님 이름 (customer)</label>
            <input
              id="customer-input"
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              placeholder="예: 정규"
            />
          </div>
          <button type="submit" className="btn primary" disabled={busy}>
            직접 POST 전송
          </button>
        </form>

        <HttpDbFlowSvg
          steps={trace?.steps ?? null}
          statusCode={trace?.statusCode ?? null}
          sqlExecuted={Boolean(trace?.sqlLog)}
          rowCount={orders.length}
        />

        <PipelineVisualizer
          trace={trace}
          orders={orders}
          busy={busy}
          onInspectOrder={(id) => void sendRequest(`/api/stage0/orders/${id}`)}
          onDeleteOrder={(id) =>
            void sendRequest(`/api/stage0/orders/${id}`, { method: 'DELETE' })
          }
        />
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 3 · 비유 ↔ 실제 코드 1:1 해부</div>
            <h2 className="section-title">왼쪽 비유 카드를 누르면 해당하는 백엔드 코드가 빛납니다</h2>
          </div>
        </div>
        <CodeAnatomy />
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">
              <BookOpen size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              Step 4 · 시니어 체크포인트 (면접 단골 질문)
            </div>
            <h2 className="section-title">Stage 0에서 꼭 짚고 넘어가야 할 3가지 왜(Why)?</h2>
          </div>
        </div>
        <div className="checkpoint-grid">
          {STAGE0_CHECKPOINTS.map((cp) => (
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
