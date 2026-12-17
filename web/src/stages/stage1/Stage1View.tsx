import { useState } from 'react';
import {
  Activity,
  BookOpen,
  Cpu,
  Flame,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';

import { StageAnatomy, type AnatomyItem } from '../../components/StageAnatomy';
import { EventLoopModelSvg } from '../../components/visuals/EventLoopModelSvg';

interface PingResult {
  index: number;
  status: number;
  elapsedMs: number;
  serverTime?: string;
}

interface LoopExperimentResult {
  mode: 'sync' | 'worker';
  heavyStatus: number;
  heavyElapsedMs: number;
  pings: PingResult[];
  avgPingMs: number;
  maxPingMs: number;
  rawHeavy: unknown;
}

interface CorsCheckResult {
  origin: string;
  mode: 'strict' | 'open';
  httpStatus: number;
  allowed: boolean;
  allowOriginHeader: string;
  reason: string;
  rawBody: unknown;
}

const STAGE1_CODE_LINES: string[] = [
  "// ❌ 1. 메인 스레드를 얼려버리는 동기 CPU 작업",
  "router.post('/heavy-sync', (c) => {",
  "  const end = performance.now() + 600;",
  "  while (performance.now() < end) { /* Event Loop 완전 정지 */ }",
  "  return c.json({ ok: true, mode: 'sync' });",
  "});",
  "",
  "// ✅ 2. 보조 주방(Worker Thread)으로 무거운 작업 분리",
  "router.post('/heavy-worker', async (c) => {",
  "  const result = await runInWorkerThread({ durationMs: 600 });",
  "  return c.json({ ok: true, mode: 'worker', result });",
  "});",
  "",
  "// 🛡️ 3. CORS 출입 명부 검사 (화이트리스트)",
  "const ALLOWED_ORIGINS = new Set(['http://localhost:5173']);",
  "router.get('/cors-check', (c) => {",
  "  const origin = c.req.query('origin') ?? '';",
  "  if (ALLOWED_ORIGINS.has(origin)) {",
  "    c.header('Access-Control-Allow-Origin', origin);",
  "    return c.json({ ok: true, allowed: true });",
  "  }",
  "  return c.json({ ok: false, allowed: false, reason: 'Origin not allowed' }, 403);",
  "});",
];

const STAGE1_ANATOMY: AnatomyItem[] = [
  {
    id: 'sync-block',
    tag: '1인 주방 마비 (Event Loop Blocking)',
    title: '셰프가 while 루프를 붙잡는 순간 모든 손님이 얼어붙는다',
    explanation:
      'JavaScript 메인 스레드는 한 번에 한 줄씩만 실행됩니다. 600ms 동안 while 루프를 돌면 그사이 도착한 가벼운 GET /ping 요청 5개도 이벤트 큐에서 꼼짝 못 하고 대기합니다.',
    highlightLines: [1, 2, 3, 4, 5, 6],
  },
  {
    id: 'worker-offload',
    tag: '보조 주방 위임 (Worker Thread)',
    title: '무거운 계산만 옆방 스레드에 넘기고 await로 기다린다',
    explanation:
      'Worker Thread가 별도 OS 스레드에서 600ms 계산을 하는 동안, 메인 셰프(Event Loop)는 자유롭게 돌아다니며 다른 손님의 /ping 요청을 10ms 이내로 즉시 처리합니다.',
    highlightLines: [8, 9, 10, 11, 12],
  },
  {
    id: 'cors-allow',
    tag: '허가된 출입 명부 (Allowlist)',
    title: '명단에 있는 출처(Origin)만 Access-Control-Allow-Origin을 발급한다',
    explanation:
      '브라우저는 다른 도메인으로 요청할 때 서버가 돌려준 Access-Control-Allow-Origin 헤더가 현재 내 출처와 일치할 때만 JavaScript가 응답 본문을 읽게 허용합니다.',
    highlightLines: [14, 15, 16, 17, 18, 19, 20],
  },
  {
    id: 'cors-block',
    tag: '미등록 사이트 차단 (403 / 헤더 누락)',
    title: 'evil-site.com처럼 명단에 없으면 헤더를 주지 않고 거절한다',
    explanation:
      '허가 헤더가 없거나 일치하지 않으면 브라우저는 보안 정책(SOP)에 따라 응답을 차단하고 콘솔에 CORS 에러를 띄웁니다.',
    highlightLines: [21, 22, 23],
  },
];

const STAGE1_CHECKPOINTS = [
  {
    title: 'Node.js는 싱글 스레드라는데 왜 동시에 수천 요청을 처리하나요?',
    body: '파일·네트워크·DB 같은 I/O 대기 작업은 OS 커널(libuv)에 맡기고 이벤트 루프가 다음 손님을 받기 때문입니다. 반대로 CPU를 오래 점유하는 동기 계산은 메인 스레드를 막아버리므로 Worker Thread나 별도 큐로 빼야 합니다.',
  },
  {
    title: 'CORS 에러는 서버가 막은 건가요, 브라우저가 막은 건가요?',
    body: '실제 차단을 집행하는 주체는 브라우저입니다! 서버가 허가 헤더(Access-Control-Allow-Origin)를 주지 않으면 브라우저가 응답 읽기를 막습니다. 그래서 curl이나 Postman에서는 통과하는데 브라우저에서만 CORS 에러가 납니다.',
  },
  {
    title: '그럼 귀찮은데 Access-Control-Allow-Origin: * 로 다 열어두면 안 되나요?',
    body: '공개 읽기 전용 API라면 가능하지만, 쿠키/세션(credentials: include)이 붙는 서비스에서는 브라우저 스펙상 "*" 자체가 금지되며, 신뢰할 수 없는 외부 출처를 열어두면 CSRF·데이터 탈취 위험이 커집니다.',
  },
];

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function Stage1View() {
  const [busyLoop, setBusyLoop] = useState(false);
  const [busyCors, setBusyCors] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [syncResult, setSyncResult] = useState<LoopExperimentResult | null>(null);
  const [workerResult, setWorkerResult] = useState<LoopExperimentResult | null>(null);
  const [activeLoopMode, setActiveLoopMode] = useState<'idle' | 'sync' | 'worker'>('idle');
  const [corsResult, setCorsResult] = useState<CorsCheckResult | null>(null);

  const runLoopExperiment = async (mode: 'sync' | 'worker') => {
    setActiveLoopMode(mode);
    setBusyLoop(true);
    setServerError(null);
    const heavyEndpoint = mode === 'sync' ? '/api/stage1/heavy-sync' : '/api/stage1/heavy-worker';

    try {
      const heavyStart = performance.now();
      const heavyPromise = fetch(heavyEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ durationMs: 600 }),
      }).then(async (res) => {
        const rawHeavy: unknown = await res.json().catch(() => ({}));
        return {
          status: res.status,
          elapsedMs: Math.round(performance.now() - heavyStart),
          rawHeavy,
        };
      });

      // heavy 요청이 Node.js 서버에 먼저 진입한 직후 5개의 가벼운 ping을 동시 발사
      await sleep(30);

      const pingPromises = [1, 2, 3, 4, 5].map(async (index): Promise<PingResult> => {
        const start = performance.now();
        const res = await fetch(`/api/stage1/ping?seq=${index}`);
        const json = asRecord(await res.json().catch(() => ({})));
        const elapsedMs = Math.round(performance.now() - start);
        const serverTime = typeof json.timestamp === 'string' ? json.timestamp : undefined;
        return { index, status: res.status, elapsedMs, serverTime };
      });

      const [heavy, pings] = await Promise.all([heavyPromise, Promise.all(pingPromises)]);
      const totalPing = pings.reduce((acc, p) => acc + p.elapsedMs, 0);
      const avgPingMs = Math.round(totalPing / pings.length);
      const maxPingMs = pings.reduce((acc, p) => Math.max(acc, p.elapsedMs), 0);

      const result: LoopExperimentResult = {
        mode,
        heavyStatus: heavy.status,
        heavyElapsedMs: heavy.elapsedMs,
        pings,
        avgPingMs,
        maxPingMs,
        rawHeavy: heavy.rawHeavy,
      };

      if (mode === 'sync') {
        setSyncResult(result);
      } else {
        setWorkerResult(result);
      }
    } catch {
      setServerError(
        '백엔드 서버(http://localhost:4000)에 연결할 수 없습니다. 루트에서 npm run dev 실행 상태를 확인해주세요.',
      );
    } finally {
      setBusyLoop(false);
    }
  };

  const runCorsCheck = async (origin: string, mode: 'strict' | 'open') => {
    setBusyCors(true);
    setServerError(null);
    try {
      const qs = new URLSearchParams({ origin, mode }).toString();
      const res = await fetch(`/api/stage1/cors-check?${qs}`);
      const rawBody: unknown = await res.json().catch(() => ({}));
      const obj = asRecord(rawBody);
      const dataObj = asRecord(obj.data);
      const merged = Object.keys(dataObj).length > 0 ? { ...obj, ...dataObj } : obj;

      const headersObj = asRecord(merged.headers);
      const headerFromBody =
        typeof headersObj['Access-Control-Allow-Origin'] === 'string'
          ? headersObj['Access-Control-Allow-Origin']
          : typeof merged.allowOrigin === 'string'
            ? merged.allowOrigin
            : null;

      const allowed =
        typeof merged.allowed === 'boolean'
          ? merged.allowed
          : res.ok && (headerFromBody === '*' || headerFromBody === origin);

      const allowOriginHeader = headerFromBody ?? '(없음 · 브라우저가 응답 읽기 차단)';

      const reason =
        typeof merged.explanation === 'string'
          ? merged.explanation
          : typeof merged.reason === 'string'
            ? merged.reason
            : typeof merged.message === 'string'
              ? merged.message
              : allowed
                ? '허가된 출처 명단(Allowlist)에 있어 브라우저가 응답 읽기를 허용합니다.'
                : '허가 명단에 없는 출처이므로 브라우저의 Same-Origin Policy가 JS 접근을 차단합니다.';

      setCorsResult({
        origin,
        mode,
        httpStatus: res.status,
        allowed,
        allowOriginHeader,
        reason,
        rawBody,
      });
    } catch {
      setServerError('CORS 검사 요청에 실패했습니다. 백엔드 서버 상태를 확인해주세요.');
    } finally {
      setBusyCors(false);
    }
  };

  const renderLatencyBars = (title: string, result: LoopExperimentResult | null, accent: string) => {
    if (!result) {
      return (
        <div className="table-panel" style={{ padding: '16px' }}>
          <div style={{ fontWeight: 800, fontSize: '13.5px', marginBottom: '6px' }}>{title}</div>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--ink-muted)' }}>
            위 버튼을 눌러 실제 600ms 작업과 5개 동시 Ping을 실행해보세요.
          </p>
        </div>
      );
    }

    const scaleMax = Math.max(700, result.heavyElapsedMs, result.maxPingMs);

    return (
      <div className="table-panel">
        <div className="table-header">
          <span>{title}</span>
          <span style={{ color: accent, fontWeight: 800 }}>
            Ping 평균 {result.avgPingMs}ms (최대 {result.maxPingMs}ms)
          </span>
        </div>
        <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '96px 1fr 64px', gap: '8px', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ink-sub)' }}>
              무거운 작업
            </span>
            <div style={{ height: '16px', background: 'var(--surface-muted)', borderRadius: '999px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.min(100, Math.max(4, (result.heavyElapsedMs / scaleMax) * 100))}%`,
                  height: '100%',
                  background: '#64748b',
                  borderRadius: '999px',
                }}
              />
            </div>
            <span style={{ fontSize: '12px', fontWeight: 700, textAlign: 'right' }}>
              {result.heavyElapsedMs}ms
            </span>
          </div>

          {result.pings.map((p) => {
            const isBlocked = p.elapsedMs >= 150;
            const barColor = isBlocked ? 'var(--err)' : 'var(--ok)';
            return (
              <div
                key={p.index}
                style={{ display: 'grid', gridTemplateColumns: '96px 1fr 64px', gap: '8px', alignItems: 'center' }}
              >
                <span style={{ fontSize: '12px', fontWeight: 700 }}>
                  Ping #{p.index} <code style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>({p.status})</code>
                </span>
                <div style={{ height: '16px', background: 'var(--surface-muted)', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(3, (p.elapsedMs / scaleMax) * 100))}%`,
                      height: '100%',
                      background: barColor,
                      borderRadius: '999px',
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
                <span style={{ fontSize: '12px', fontWeight: 800, textAlign: 'right', color: barColor }}>
                  {p.elapsedMs}ms
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div>
      <header className="hero">
        <div className="hero-kicker">
          <Sparkles size={14} /> STAGE 1 · Event Loop & CORS — 싱글 스레드 주방과 브라우저 출입 명부
        </div>
        <h1>왜 무거운 계산 하나가 모든 손님의 화면을 얼려버릴까?</h1>
        <p>
          Node.js는 요리사(메인 스레드)가 1명인 주방입니다. 600ms짜리 무거운 작업을 주방에서 직접
          붙잡고 있으면 다른 손님의 가벼운 <code>/ping</code> 요청 5개도 통째로 멈춥니다. Worker
          Thread 분리와 브라우저 CORS 출입 검사를 실제 서버에서 직접 눌러 비교해보세요.
        </p>
      </header>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 1 · 초등학생 1분 비유</div>
            <h2 className="section-title">1인 주방의 비밀과 브라우저 출입 명부</h2>
          </div>
        </div>
        <div className="metaphor-grid">
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Activity size={18} />
            </div>
            <div className="metaphor-role">Event Loop · 메인 스레드</div>
            <h3>눈치 빠른 1인 셰프</h3>
            <p>
              라면 물 끓기를 기다리는 동안 다른 손님 주문을 받습니다. 하지만 직접 600ms 동안 반죽을
              치기 시작하면 카운터가 멈춥니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Flame size={18} />
            </div>
            <div className="metaphor-role">Blocking Sync · 동기 연산</div>
            <h3>셰프가 직접 칼질 붙잡기</h3>
            <p>
              <code>heavy-sync</code>처럼 메인 스레드를 묶어버리면 단순 안부 인사(<code>/ping</code>
              )조차 600ms 뒤에야 응답을 받습니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Cpu size={18} />
            </div>
            <div className="metaphor-role">Worker Thread · 멀티 스레드</div>
            <h3>옆방 보조 요리사</h3>
            <p>
              무거운 계산만 <code>Worker</code>에 맡겨두면 메인 셰프는 5명의 가벼운 요청을 20ms
              이내로 척척 응대합니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <ShieldCheck size={18} />
            </div>
            <div className="metaphor-role">CORS · 출입 명부 검사</div>
            <h3>수상한 출처 차단 경비원</h3>
            <p>
              <code>evil-site.com</code> 같은 낯선 사이트가 내 API를 몰래 읽지 못하도록 브라우저가
              허가 헤더를 대조합니다.
            </p>
          </div>
        </div>
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 2 · 직접 눌러서 고장 내보기 (Real Backend Lab)</div>
            <h2 className="section-title">실험 A: 메인 스레드 블로킹 vs Worker Thread 지연 시간 비교</h2>
            <p className="section-subtitle">
              600ms 무거운 작업(<code>POST /api/stage1/heavy-sync</code> vs{' '}
              <code>/heavy-worker</code>)을 돌리는 동안 가벼운 <code>GET /api/stage1/ping</code> 5개를
              동시에 쏘아 실제 응답 시간(ms)을 측정합니다.
            </p>
          </div>
        </div>

        {serverError && <div className="server-offline">{serverError}</div>}

        <div className="preset-row">
          <button
            type="button"
            className="btn danger"
            disabled={busyLoop}
            onClick={() => void runLoopExperiment('sync')}
          >
            <Flame size={14} /> 💥 메인 스레드 막고 Ping 5개 동시 발사 (heavy-sync)
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={busyLoop}
            onClick={() => void runLoopExperiment('worker')}
          >
            <Zap size={14} /> ⚡ Worker Thread로 분리하고 Ping 5개 동시 발사 (heavy-worker)
          </button>
        </div>

        {syncResult && workerResult && (
          <div className="status-banner ok">
            <span>
              🎉 체감 차이 확인! 동기 블로킹 평균 Ping {syncResult.avgPingMs}ms → Worker 분리 후{' '}
              {workerResult.avgPingMs}ms
            </span>
            <span>
              약 {Math.max(1, Math.round(syncResult.avgPingMs / Math.max(1, workerResult.avgPingMs)))}배
              빠른 응답
            </span>
          </div>
        )}

        <EventLoopModelSvg
          mode={activeLoopMode}
          busy={busyLoop}
          avgPingMs={
            activeLoopMode === 'sync'
              ? (syncResult?.avgPingMs ?? null)
              : activeLoopMode === 'worker'
                ? (workerResult?.avgPingMs ?? null)
                : null
          }
          heavyMs={
            activeLoopMode === 'sync'
              ? (syncResult?.heavyElapsedMs ?? null)
              : activeLoopMode === 'worker'
                ? (workerResult?.heavyElapsedMs ?? null)
                : null
          }
        />

        <div className="inspector-grid" style={{ marginBottom: '22px' }}>
          {renderLatencyBars('💥 동기 블로킹 (heavy-sync + Ping ×5)', syncResult, 'var(--err)')}
          {renderLatencyBars('⚡ Worker 분리 (heavy-worker + Ping ×5)', workerResult, 'var(--ok)')}
        </div>

        <div
          style={{
            borderTop: '1px solid var(--border)',
            paddingTop: '20px',
            marginTop: '8px',
          }}
        >
          <div className="section-head" style={{ marginBottom: '12px' }}>
            <div>
              <h3 className="section-title" style={{ fontSize: '16.5px', marginTop: 0 }}>
                실험 B: CORS 출입 명부 검사 (<code>GET /api/stage1/cors-check</code>)
              </h3>
              <p className="section-subtitle">
                허용된 내 사이트(<code>http://localhost:5173</code>)와 악성 사이트(
                <code>https://evil-site.com</code>)를 눌러 서버가 내려주는{' '}
                <code>Access-Control-Allow-Origin</code> 헤더 차이를 확인하세요.
              </p>
            </div>
          </div>

          <div className="preset-row">
            <button
              type="button"
              className="btn primary"
              disabled={busyCors}
              onClick={() => void runCorsCheck('http://localhost:5173', 'strict')}
            >
              <Users size={14} /> ✅ 허용 출처 테스트 (localhost:5173 · strict)
            </button>
            <button
              type="button"
              className="btn danger"
              disabled={busyCors}
              onClick={() => void runCorsCheck('https://evil-site.com', 'strict')}
            >
              <ShieldCheck size={14} /> 🚫 악성 출처 차단 (evil-site.com · strict)
            </button>
            <button
              type="button"
              className="btn warn"
              disabled={busyCors}
              onClick={() => void runCorsCheck('https://evil-site.com', 'open')}
            >
              ⚠️ 전체 개방 모드 비교 (evil-site.com · open)
            </button>
          </div>

          {corsResult && (
            <div>
              <div className={`status-banner ${corsResult.allowed ? 'ok' : 'error'}`}>
                <span>
                  {corsResult.allowed
                    ? `✅ 브라우저 허용 (${corsResult.httpStatus}) — ${corsResult.reason}`
                    : `🚫 브라우저 차단 (${corsResult.httpStatus}) — ${corsResult.reason}`}
                </span>
                <span>mode={corsResult.mode}</span>
              </div>
              <div className="inspector-grid">
                <div className="code-panel">
                  <div className="code-panel-title">
                    <span>응답 헤더 검사</span>
                    <span>Origin: {corsResult.origin}</span>
                  </div>
                  <pre>
                    {[
                      `Request Origin: ${corsResult.origin}`,
                      `Policy Mode: ${corsResult.mode}`,
                      `HTTP Status: ${corsResult.httpStatus}`,
                      `Access-Control-Allow-Origin: ${corsResult.allowOriginHeader}`,
                      `브라우저 판정: ${corsResult.allowed ? 'ALLOW (JS에서 응답 읽기 가능)' : 'BLOCK (SOP 정책 위반으로 차단)'}`,
                    ].join('\n')}
                  </pre>
                </div>
                <div className="code-panel">
                  <div className="code-panel-title">
                    <span>서버 실제 JSON 응답</span>
                    <span>/api/stage1/cors-check</span>
                  </div>
                  <pre>{JSON.stringify(corsResult.rawBody, null, 2)}</pre>
                </div>
              </div>
            </div>
          )}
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
          items={STAGE1_ANATOMY}
          codeLines={STAGE1_CODE_LINES}
          ariaLabel="Stage 1 Event Loop 및 CORS 코드 해부"
        />
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">
              <BookOpen size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              Step 4 · 시니어 체크포인트 (면접 단골 질문)
            </div>
            <h2 className="section-title">Stage 1에서 꼭 짚고 넘어가야 할 3가지 왜(Why)?</h2>
          </div>
        </div>
        <div className="checkpoint-grid">
          {STAGE1_CHECKPOINTS.map((cp) => (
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
