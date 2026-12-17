import { useEffect, useState } from 'react';
import {
  BookOpen,
  Flame,
  Gauge,
  Radio,
  RotateCcw,
  Server,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';

import { StageAnatomy, type AnatomyItem } from '../../components/StageAnatomy';
import { ScaleCacheModelSvg } from '../../components/visuals/ScaleCacheModelSvg';

interface CacheCallItem {
  id: number;
  source: string;
  dbHitCount: number;
}

interface CacheExperimentResult {
  mode: 'naive' | 'singleflight';
  dbHits: number;
  coalescedCount: number;
  cacheHitCount: number;
  elapsedMs: number;
  calls: CacheCallItem[];
}

interface RateLimitCallItem {
  seq: number;
  status: number;
  allowed: boolean;
  remainingTokens: number;
  retryAfterSec?: number;
}

interface PubSubEntry {
  id: string;
  from: 'A' | 'B';
  message: string;
  via: string;
  at: string;
}

const STAGE6_CODE_LINES: string[] = [
  "// 1. Cache Stampede 방어 — Singleflight로 동시 15개 요청의 DB 조회를 단 1번으로 합치기",
  "if (inFlightPromise !== null) {",
  "  const data = await inFlightPromise; // 뒤따라온 14개 요청은 DB에 안 가고 합류(coalesced)!",
  "  return c.json({ ok: true, source: 'coalesced', dbHitCount, data });",
  "}",
  "inFlightPromise = loadFromSlowDb().finally(() => { inFlightPromise = null; });",
  "",
  "// 2. Token Bucket Rate Limiter — 버킷(최대 5개)이 비면 429 Too Many Requests 차단",
  "refillTokens(Date.now()); // 초당 1토큰 자동 충전",
  "if (tokens < 1) {",
  "  c.header('Retry-After', String(retryAfterSec));",
  "  return c.json({ ok: false, allowed: false, remainingTokens: 0 }, 429);",
  "}",
  "tokens -= 1;",
  "",
  "// 3. 서버 2대 수평 확장 — 로컬 메모리(단절) vs 중앙 Pub/Sub 브로커(동기화)",
  "if (mode === 'local') {",
  "  nodeALog.push(entry); // ❌ Node B 메모리는 전혀 알지 못함!",
  "} else {",
  "  broker.emit('broadcast', event); // ✅ Node A · Node B 모두 실시간 수신!",
  "}",
];

const STAGE6_ANATOMY: AnatomyItem[] = [
  {
    id: 'singleflight-cache',
    tag: '캐시 폭주 방어 (Singleflight Coalescing)',
    title: '캐시가 만료된 순간 15명이 몰려와도 DB에는 대표 1명만 다녀온다',
    explanation:
      '캐시가 비는 순간 15개 요청이 동시에 DB를 때리면(Cache Stampede) DB가 뻗어버립니다. 진행 중인 조회 Promise를 공유(Singleflight)하면 DB 조회는 단 1회만 일어나고 나머지 14명은 결과를 나눠 받습니다.',
    highlightLines: [1, 2, 3, 4, 5, 6],
  },
  {
    id: 'token-bucket',
    tag: '입장권 통제 (Token Bucket Rate Limit)',
    title: '버킷에 남은 입장권(5장)이 다 떨어지면 429로 정중히 거절한다',
    explanation:
      '악성 봇이나 버그 난 클라이언트가 초당 수천 번 API를 때릴 때 서버 전체가 죽지 않도록, 버킷 용량(5개)을 넘은 요청은 429 Too Many Requests와 Retry-After 헤더로 차단합니다.',
    highlightLines: [8, 9, 10, 11, 12, 13, 14],
  },
  {
    id: 'multi-node-pubsub',
    tag: '서버 2대 동기화 (Redis / Pub-Sub Broker)',
    title: '서버를 2대로 늘리면 로컬 메모리가 찢어지므로 중앙 방송망을 둔다',
    explanation:
      'Node A 메모리에만 메시지를 쓰면 Node B에 붙은 사용자는 영원히 알림을 못 받습니다. Redis Pub/Sub 같은 중앙 브로커를 두어야 모든 서버 노드가 동일한 이벤트를 실시간 공유합니다.',
    highlightLines: [16, 17, 18, 19, 20, 21],
  },
];

const STAGE6_CHECKPOINTS = [
  {
    title: '캐시 TTL이 동시에 만료되어 DB가 죽는 Cache Stampede(Thundering Herd)를 막는 또 다른 방법은?',
    body: 'Singleflight(요청 합치기) 외에도 TTL에 랜덤 시간(Jitter)을 섞어 만료 시점을 분산시키거나, 만료 직전에 백그라운드에서 미리 갱신하는 Probabilistic Early Expiration 기법을 함께 씁니다.',
  },
  {
    title: '서버가 여러 대일 때 Rate Limiter를 Node.js 메모리 변수로 만들면 어떤 문제가 생기나요?',
    body: '서버 3대에 각자 5개씩 허용하면 사용자가 로드밸런서를 거쳐 총 15번 통과하게 됩니다. 멀티 노드 환경에서는 Redis(Lua 스크립트 + INCR/EXPIRE 또는 Token Bucket)를 중앙 저장소로 사용해 일관되게 제한합니다.',
  },
  {
    title: '수평 확장(Scale-Out)할 때 서버는 왜 Stateless(무상태)여야 하나요?',
    body: '사용자의 첫 요청은 Node A로, 두 번째 요청은 Node B로 갈 수 있습니다. 세션·캐시·채팅 방송 상태가 특정 서버 메모리에 갇혀 있으면 스케일 아웃·배포·장애 복구가 불가능하므로 상태를 DB·Redis·메시지 브로커로 외부화합니다.',
  },
];

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function parsePubSubList(raw: unknown): PubSubEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const r = asRecord(item);
    const from: 'A' | 'B' = r.from === 'B' ? 'B' : 'A';
    return {
      id: String(r.id ?? ''),
      from,
      message: String(r.message ?? ''),
      via: String(r.via ?? 'local'),
      at: String(r.at ?? ''),
    };
  });
}

export function Stage6View() {
  const [serverError, setServerError] = useState<string | null>(null);

  // Lab 1: Cache Stampede
  const [busyCache, setBusyCache] = useState(false);
  const [naiveCache, setNaiveCache] = useState<CacheExperimentResult | null>(null);
  const [sfCache, setSfCache] = useState<CacheExperimentResult | null>(null);

  // Lab 2: Rate Limiter
  const [busyRate, setBusyRate] = useState(false);
  const [remainingTokens, setRemainingTokens] = useState<number>(5);
  const [rateLogs, setRateLogs] = useState<RateLimitCallItem[]>([]);

  // Lab 3: Multi-Node Pub/Sub
  const [busyPubSub, setBusyPubSub] = useState(false);
  const [pubMsg, setPubMsg] = useState<string>('🎉 플래시 세일 오픈!');
  const [nodeA, setNodeA] = useState<PubSubEntry[]>([]);
  const [nodeB, setNodeB] = useState<PubSubEntry[]>([]);
  const [lastPubSubMode, setLastPubSubMode] = useState<'local' | 'pubsub' | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/stage6/pubsub/state');
        const obj = asRecord(await res.json());
        if (cancelled) return;
        setNodeA(parsePubSubList(obj.nodeA));
        setNodeB(parsePubSubList(obj.nodeB));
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

  // --- Lab 1 Handler ---
  const runCacheStorm = async (mode: 'naive' | 'singleflight') => {
    setBusyCache(true);
    setServerError(null);
    const endpoint = mode === 'naive' ? '/api/stage6/cache/naive' : '/api/stage6/cache/singleflight';

    try {
      await fetch('/api/stage6/cache/reset', { method: 'POST' });
      const started = performance.now();
      const calls = await Promise.all(
        Array.from({ length: 15 }, (_, idx) => idx + 1).map(async (id): Promise<CacheCallItem> => {
          const res = await fetch(endpoint);
          const obj = asRecord(await res.json());
          return {
            id,
            source: String(obj.source ?? 'db'),
            dbHitCount: typeof obj.dbHitCount === 'number' ? obj.dbHitCount : 0,
          };
        }),
      );
      const elapsedMs = Math.round(performance.now() - started);

      const statsRes = await fetch('/api/stage6/cache/stats');
      const statsObj = asRecord(await statsRes.json());
      const dbHits =
        typeof statsObj.dbHitCount === 'number'
          ? statsObj.dbHitCount
          : calls.filter((c) => c.source === 'db').length;

      const result: CacheExperimentResult = {
        mode,
        dbHits,
        coalescedCount: calls.filter((c) => c.source === 'coalesced').length,
        cacheHitCount: calls.filter((c) => c.source === 'cache').length,
        elapsedMs,
        calls,
      };

      if (mode === 'naive') {
        setNaiveCache(result);
      } else {
        setSfCache(result);
      }
    } catch {
      setServerError('캐시 폭주 실험 중 오류가 발생했습니다.');
    } finally {
      setBusyCache(false);
    }
  };

  // --- Lab 2 Handlers ---
  const runRateBurst = async () => {
    setBusyRate(true);
    setServerError(null);
    try {
      const results: RateLimitCallItem[] = [];
      for (let seq = 1; seq <= 8; seq += 1) {
        const res = await fetch('/api/stage6/ratelimit/request');
        const obj = asRecord(await res.json());
        const remaining = typeof obj.remainingTokens === 'number' ? obj.remainingTokens : 0;
        const retryAfterSec = typeof obj.retryAfterSec === 'number' ? obj.retryAfterSec : undefined;
        results.push({
          seq,
          status: res.status,
          allowed: Boolean(obj.allowed),
          remainingTokens: remaining,
          retryAfterSec,
        });
        setRemainingTokens(remaining);
      }
      setRateLogs(results);
    } catch {
      setServerError('Rate Limit 요청 중 오류가 발생했습니다.');
    } finally {
      setBusyRate(false);
    }
  };

  const resetRateLimit = async () => {
    setBusyRate(true);
    setServerError(null);
    try {
      const res = await fetch('/api/stage6/ratelimit/reset', { method: 'POST' });
      const obj = asRecord(await res.json());
      setRemainingTokens(typeof obj.remainingTokens === 'number' ? obj.remainingTokens : 5);
      setRateLogs([]);
    } catch {
      setServerError('토큰 버킷 초기화에 실패했습니다.');
    } finally {
      setBusyRate(false);
    }
  };

  // --- Lab 3 Handlers ---
  const publishMessage = async (senderNode: 'A' | 'B', mode: 'local' | 'pubsub') => {
    setLastPubSubMode(mode);
    setBusyPubSub(true);
    setServerError(null);
    try {
      const res = await fetch('/api/stage6/pubsub/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderNode,
          mode,
          message: pubMsg.trim() || '안녕하세요!',
        }),
      });
      const obj = asRecord(await res.json());
      if (res.ok) {
        setNodeA(parsePubSubList(obj.nodeA));
        setNodeB(parsePubSubList(obj.nodeB));
      }
    } catch {
      setServerError('Pub/Sub 메시지 발행 중 오류가 발생했습니다.');
    } finally {
      setBusyPubSub(false);
    }
  };

  const resetPubSub = async () => {
    setBusyPubSub(true);
    setServerError(null);
    try {
      await fetch('/api/stage6/pubsub/reset', { method: 'POST' });
      setNodeA([]);
      setNodeB([]);
    } catch {
      setServerError('노드 인박스 초기화에 실패했습니다.');
    } finally {
      setBusyPubSub(false);
    }
  };

  const renderNodeInbox = (title: string, entries: PubSubEntry[], badgeText: string) => (
    <div className="table-panel">
      <div className="table-header">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <Server size={14} /> {title}
        </span>
        <span style={{ color: 'var(--brand)', fontWeight: 700 }}>
          {badgeText} · 수신 {entries.length}건
        </span>
      </div>
      <div style={{ padding: '12px', minHeight: '140px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {entries.length === 0 ? (
          <div style={{ color: 'var(--ink-muted)', fontSize: '12.5px', padding: '16px 4px', textAlign: 'center' }}>
            수신된 메시지가 없습니다.
          </div>
        ) : (
          entries.map((entry) => (
            <div
              key={`${entry.id}-${entry.via}`}
              style={{
                padding: '9px 11px',
                borderRadius: 'var(--radius-sm)',
                background: entry.via === 'pubsub' ? 'var(--ok-soft)' : 'var(--warn-soft)',
                border: `1px solid ${entry.via === 'pubsub' ? 'var(--ok-border)' : '#fde68a'}`,
                fontSize: '12.5px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, marginBottom: '2px' }}>
                <span>발신: Node {entry.from}</span>
                <code>via: {entry.via}</code>
              </div>
              <div>{entry.message}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  const allowedRateCount = rateLogs.filter((r) => r.allowed).length;
  const blockedRateCount = rateLogs.length - allowedRateCount;

  return (
    <div>
      <header className="hero">
        <div className="hero-kicker">
          <Sparkles size={14} /> STAGE 6 · 대규모 트래픽 & 수평 확장 — 캐시 폭주 · Rate Limit · 멀티 노드 Pub/Sub
        </div>
        <h1>접속자가 100배 폭증하고 서버를 2대로 늘리면 무슨 일이 벌어질까?</h1>
        <p>
          시니어 백엔드 아키텍처의 3대 핵심 관문인 <strong>Cache Stampede vs Singleflight</strong>,{' '}
          <strong>Token Bucket Rate Limiter (429)</strong>,{' '}
          <strong>Multi-Node Pub/Sub 메시지 동기화</strong>를 실제 서버에서 한 번에 실험해보세요.
        </p>
      </header>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 1 · 초등학생 1분 비유</div>
            <h2 className="section-title">대규모 트래픽 방어의 3가지 무기</h2>
          </div>
        </div>
        <div className="metaphor-grid">
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Flame size={18} />
            </div>
            <div className="metaphor-role">Cache Stampede · 캐시 폭주</div>
            <h3>냉동창고에 15명이 우르르!</h3>
            <p>
              카운터 메모장(캐시)이 지워진 순간 15명이 동시에 느린 창고(DB)로 달려가 DB를 마비시킵니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Zap size={18} />
            </div>
            <div className="metaphor-role">Singleflight · 요청 합치기</div>
            <h3>대표 1명만 창고 다녀오기</h3>
            <p>
              15명이 몰려와도 1명만 DB에서 가져오고, 나머지 14명은 그 결과를 합류(coalesced)해
              받아갑니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Gauge size={18} />
            </div>
            <div className="metaphor-role">Token Bucket · 429 차단</div>
            <h3>초당 충전되는 5장짜리 티켓</h3>
            <p>
              누군가 초당 8번 폭주 요청을 보내면 5개만 통과(<code>200</code>)시키고 나머지 3개는{' '}
              <code>429</code>로 막아 서버를 지킵니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Radio size={18} />
            </div>
            <div className="metaphor-role">Multi-Node Pub/Sub</div>
            <h3>분점 2곳을 잇는 중앙 방송망</h3>
            <p>
              서버를 A·B 2대로 늘리면 각자 메모리가 달라집니다. 중앙 Pub/Sub 방송망을 통해야 A·B가
              같은 알림을 받습니다.
            </p>
          </div>
        </div>
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 2 · 직접 눌러서 고장 내보기 (3가지 실전 분산 실험)</div>
            <h2 className="section-title">실험 1: Cache Stampede (DB 15회 폭격) vs Singleflight (DB 1회)</h2>
            <p className="section-subtitle">
              캐시를 비운 직후 15개 동시 요청을 쏘아 실제 느린 DB(180ms) 호출 횟수(<code>dbHitCount</code>
              )가 15회 vs 1회로 갈리는 현상을 확인하세요.
            </p>
          </div>
        </div>

        {serverError && <div className="server-offline">{serverError}</div>}

        <ScaleCacheModelSvg
          naiveDbHits={naiveCache?.dbHits ?? null}
          singleflightDbHits={sfCache?.dbHits ?? null}
          pubsubMode={lastPubSubMode}
          nodeACount={nodeA.length}
          nodeBCount={nodeB.length}
        />

        <div className="preset-row">
          <button
            type="button"
            className="btn danger"
            disabled={busyCache}
            onClick={() => void runCacheStorm('naive')}
          >
            💥 캐시 비우고 15개 동시 폭격 (/cache/naive → DB 15회!)
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={busyCache}
            onClick={() => void runCacheStorm('singleflight')}
          >
            <ShieldCheck size={14} /> 🛡️ 캐시 비우고 Singleflight 15개 동시 요청 (DB 1회!)
          </button>
        </div>

        <div className="inspector-grid" style={{ marginBottom: '24px' }}>
          <div className="table-panel">
            <div className="table-header">
              <span>💥 Naive 캐시 (Stampede)</span>
              <span style={{ color: 'var(--err)', fontWeight: 800 }}>
                {naiveCache ? `DB 조회 ${naiveCache.dbHits}회! (${naiveCache.elapsedMs}ms)` : '미실행'}
              </span>
            </div>
            <div style={{ padding: '12px' }}>
              {!naiveCache ? (
                <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--ink-muted)' }}>
                  위 Naive 폭격 버튼을 눌러보세요.
                </p>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {naiveCache.calls.map((c) => (
                    <span
                      key={c.id}
                      className="pill"
                      style={{
                        background: 'var(--err-soft)',
                        color: 'var(--err)',
                        border: '1px solid var(--err-border)',
                      }}
                    >
                      #{c.id} {c.source.toUpperCase()}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="table-panel">
            <div className="table-header">
              <span>🛡️ Singleflight 캐시</span>
              <span style={{ color: 'var(--ok)', fontWeight: 800 }}>
                {sfCache
                  ? `DB 조회 단 ${sfCache.dbHits}회 · 합류 ${sfCache.coalescedCount}건 (${sfCache.elapsedMs}ms)`
                  : '미실행'}
              </span>
            </div>
            <div style={{ padding: '12px' }}>
              {!sfCache ? (
                <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--ink-muted)' }}>
                  위 Singleflight 버튼을 눌러보세요.
                </p>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {sfCache.calls.map((c) => {
                    const isDb = c.source === 'db';
                    return (
                      <span
                        key={c.id}
                        className="pill"
                        style={{
                          background: isDb ? 'var(--brand-soft)' : 'var(--ok-soft)',
                          color: isDb ? 'var(--brand)' : 'var(--ok)',
                          border: `1px solid ${isDb ? 'var(--brand-border)' : 'var(--ok-border)'}`,
                        }}
                      >
                        #{c.id} {isDb ? 'DB (대표 1명)' : 'COALESCED'}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Lab 2: Token Bucket Rate Limiter */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '20px', marginBottom: '24px' }}>
          <div className="section-head" style={{ marginBottom: '12px' }}>
            <div>
              <h3 className="section-title" style={{ fontSize: '16.5px', marginTop: 0 }}>
                실험 2: Token Bucket Rate Limiter (버킷 용량 5개 · 초당 1개 리필)
              </h3>
              <p className="section-subtitle">
                8번 연속 API 요청을 보내면 처음 5개는 초록색 <code>200 OK</code>, 나머지 3개는 빨간색{' '}
                <code>429 Too Many Requests</code>로 차단됩니다.
              </p>
            </div>
            <button
              type="button"
              className="btn sm"
              disabled={busyRate}
              onClick={() => void resetRateLimit()}
            >
              <RotateCcw size={13} /> 토큰 5개 리필 초기화
            </button>
          </div>

          <div className="preset-row" style={{ alignItems: 'center' }}>
            <button
              type="button"
              className="btn warn"
              disabled={busyRate}
              onClick={() => void runRateBurst()}
            >
              <Flame size={14} /> 🔥 API 8번 연속 요청 (/ratelimit/request × 8)
            </button>
            <span style={{ fontSize: '13px', fontWeight: 800, color: 'var(--ink-sub)' }}>
              현재 남은 토큰: <strong style={{ color: 'var(--brand)' }}>{remainingTokens} / 5</strong>
            </span>
          </div>

          {rateLogs.length > 0 && (
            <div>
              <div className={`status-banner ${blockedRateCount > 0 ? 'ok' : 'error'}`}>
                <span>
                  통과 {allowedRateCount}건 (200 OK) · 차단 {blockedRateCount}건 (429 Too Many
                  Requests)
                </span>
                <span>1초 기다리면 토큰이 1개씩 자동 충전됩니다</span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: '8px',
                }}
              >
                {rateLogs.map((r) => (
                  <div
                    key={r.seq}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: r.allowed ? 'var(--ok-soft)' : 'var(--err-soft)',
                      border: `1px solid ${r.allowed ? 'var(--ok-border)' : 'var(--err-border)'}`,
                      color: r.allowed ? '#065f46' : '#991b1b',
                      fontSize: '12px',
                      fontWeight: 800,
                    }}
                  >
                    <div>
                      요청 #{r.seq} · {r.status} {r.allowed ? 'OK' : 'TOO MANY'}
                    </div>
                    <div style={{ fontWeight: 500, marginTop: '2px' }}>
                      {r.allowed
                        ? `남은 토큰: ${r.remainingTokens}`
                        : `Retry-After: ${r.retryAfterSec ?? 1}초`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Lab 3: Multi-Node Pub/Sub */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '20px' }}>
          <div className="section-head" style={{ marginBottom: '12px' }}>
            <div>
              <h3 className="section-title" style={{ fontSize: '16.5px', marginTop: 0 }}>
                실험 3: 서버 2대 수평 확장 — 로컬 메모리 단절 vs 중앙 Pub/Sub 방송
              </h3>
              <p className="section-subtitle">
                Node A에서 메시지를 발행할 때 <code>mode: &apos;local&apos;</code>은 Node B가 놓치고,{' '}
                <code>mode: &apos;pubsub&apos;</code>은 Node A·B 모두 동시에 수신합니다.
              </p>
            </div>
            <button
              type="button"
              className="btn sm"
              disabled={busyPubSub}
              onClick={() => void resetPubSub()}
            >
              <RotateCcw size={13} /> 인박스 초기화
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px',
              alignItems: 'flex-end',
              padding: '14px',
              background: 'var(--surface-muted)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              marginBottom: '14px',
            }}
          >
            <div className="field" style={{ flex: '1 1 220px' }}>
              <label htmlFor="stage6-pubsub-msg">Node A에서 보낼 실시간 알림 메시지</label>
              <input
                id="stage6-pubsub-msg"
                value={pubMsg}
                onChange={(e) => setPubMsg(e.target.value)}
                placeholder="예: 새 채팅 메시지가 도착했습니다!"
              />
            </div>
            <button
              type="button"
              className="btn danger"
              disabled={busyPubSub}
              onClick={() => void publishMessage('A', 'local')}
            >
              ⚠️ 로컬 메모리로 발행 (Node A → mode: local)
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={busyPubSub}
              onClick={() => void publishMessage('A', 'pubsub')}
            >
              <Radio size={14} /> 📡 Pub/Sub 브로커로 발행 (Node A → mode: pubsub)
            </button>
          </div>

          <div className="inspector-grid">
            {renderNodeInbox('Server Node A (서울 1호기)', nodeA, '발신 서버')}
            {renderNodeInbox('Server Node B (서울 2호기)', nodeB, '다른 인스턴스')}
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
          items={STAGE6_ANATOMY}
          codeLines={STAGE6_CODE_LINES}
          ariaLabel="Stage 6 캐시 Singleflight, Rate Limit, Pub/Sub 코드 해부"
        />
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">
              <BookOpen size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              Step 4 · 시니어 체크포인트 (면접 단골 질문)
            </div>
            <h2 className="section-title">Stage 6에서 꼭 짚고 넘어가야 할 3가지 왜(Why)?</h2>
          </div>
        </div>
        <div className="checkpoint-grid">
          {STAGE6_CHECKPOINTS.map((cp) => (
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
