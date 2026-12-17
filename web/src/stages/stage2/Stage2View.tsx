import { useEffect, useState } from 'react';
import {
  BookOpen,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
} from 'lucide-react';

import { StageAnatomy, type AnatomyItem } from '../../components/StageAnatomy';
import { AuthRefreshModelSvg } from '../../components/visuals/AuthRefreshModelSvg';

interface LoginState {
  accessToken: string;
  refreshToken: string;
  expiresInSec: number;
  expiresAtMs: number;
  decodedHeader: Record<string, unknown>;
  decodedPayload: Record<string, unknown>;
}

interface SingleApiLog {
  label: string;
  endpoint: string;
  status: number;
  ok: boolean;
  code?: string;
  message: string;
  rawBody: unknown;
}

interface ConcurrentCallItem {
  callerId: number;
  refreshStatus: number;
  meStatus?: number;
  code?: string;
  ok: boolean;
  detail: string;
}

interface RaceExperimentResult {
  mode: 'naive' | 'single-flight';
  networkRefreshCalls: number;
  successCount: number;
  failCount: number;
  items: ConcurrentCallItem[];
}

const STAGE2_CODE_LINES: string[] = [
  "// 1. 서명(HMAC-SHA256) 검증 — Payload를 1글자만 고쳐도 즉시 들통남",
  "const expectedSig = createHmac('sha256', JWT_SECRET)",
  "  .update(`${encodedHeader}.${encodedPayload}`).digest('base64url');",
  "if (!timingSafeEqual(Buffer.from(providedSig), Buffer.from(expectedSig))) {",
  "  return c.json({ ok: false, code: 'INVALID_SIGNATURE' }, 401);",
  "}",
  "",
  "// 2. Refresh Token Rotation — 1회 사용 즉시 폐기(revoked = 1)",
  "const updated = db.prepare(",
  "  'UPDATE stage2_refresh_tokens SET revoked = 1 WHERE token = ? AND revoked = 0'",
  ").run(refreshToken);",
  "if (updated.changes === 0) {",
  "  return c.json({ ok: false, code: 'TOKEN_REUSE_DETECTED' }, 401);",
  "}",
  "",
  "// 3. 프론트엔드 시니어 해법: Single-Flight Promise Queue",
  "let inFlightRefresh: Promise<RefreshResult> | null = null;",
  "function refreshOnce(refreshToken: string) {",
  "  if (!inFlightRefresh) {",
  "    inFlightRefresh = callRefreshApi(refreshToken).finally(() => {",
  "      inFlightRefresh = null;",
  "    });",
  "  }",
  "  return inFlightRefresh; // 동시 5개 요청이 단 1번의 네트워크 응답을 공유!",
  "}",
];

const STAGE2_ANATOMY: AnatomyItem[] = [
  {
    id: 'jwt-sign',
    tag: '위조 방지 도장 (HMAC-SHA256)',
    title: '누구나 내용(Payload)을 읽을 수 있지만, 비밀키 없이는 도장을 못 찍는다',
    explanation:
      'JWT의 가운데(Payload)는 암호화가 아니라 단순 Base64 인코딩입니다. 해커가 사용자 이름을 admin으로 바꿔 보내도 서버 비밀키로 다시 계산한 서명과 달라져 401 INVALID_SIGNATURE로 즉시 차단됩니다.',
    highlightLines: [1, 2, 3, 4, 5, 6],
  },
  {
    id: 'rt-rotation',
    tag: '1회용 재발급 티켓 (Refresh Token Rotation)',
    title: 'Refresh Token은 한 번 쓰면 즉시 폐기되고 새 티켓으로 교체된다',
    explanation:
      '보안을 위해 서버는 DB에서 revoked = 0인 토큰을 원자적으로 revoked = 1로 바꿉니다. 같은 토큰으로 두 번째 요청이 오면 "탈취 또는 중복 사용(TOKEN_REUSE_DETECTED)"으로 401을 뱉습니다.',
    highlightLines: [8, 9, 10, 11, 12, 13, 14],
  },
  {
    id: 'single-flight',
    tag: '동시 갱신 합치기 (Single-Flight Queue)',
    title: 'API 5개가 동시에 만료를 만나도 갱신 요청은 단 1번만 보낸다',
    explanation:
      '대시보드 페이지처럼 API 5개가 동시에 401을 맞으면 각자 /refresh를 쏘다 4개가 전멸합니다. 진행 중인 Promise 하나를 공유(inFlightRefresh)하면 1번만 갱신하고 5개 모두 새 토큰으로 성공합니다.',
    highlightLines: [16, 17, 18, 19, 20, 21, 22, 23, 24, 25],
  },
];

const STAGE2_CHECKPOINTS = [
  {
    title: 'JWT는 암호화되어 있으니 비밀번호나 주민번호를 넣어도 안전한가요?',
    body: '절대 아닙니다! JWT Payload는 단순 Base64Url 인코딩이라 누구나 브라우저에서 1초 만에 디코딩할 수 있습니다. 서명(Signature)은 "위조 방지"이지 "비밀 숨기기"가 아닙니다.',
  },
  {
    title: '왜 Access Token 수명을 짧게(몇 분) 두고 Refresh Token을 따로 두나요?',
    body: 'JWT는 서버 DB를 안 보고 통과시키는 구조라 탈취되어도 만료 전까지 강제 로그아웃이 어렵습니다. 그래서 Access Token 수명은 짧게 두고, 길게 유지되는 Refresh Token만 DB에 저장해 필요 시 폐기(revoke)합니다.',
  },
  {
    title: '실무에서 Refresh Token은 어디에 저장하는 것이 가장 안전한가요?',
    body: 'JavaScript로 읽을 수 있는 localStorage는 XSS 공격에 그대로 털립니다. 실무에서는 Refresh Token을 HttpOnly + Secure + SameSite 쿠키에 담아 브라우저가 자동으로만 전송하게 설계합니다.',
  },
];

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function encodeBase64UrlUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> {
  try {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const binary = atob(base64 + pad);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return asRecord(JSON.parse(json));
  } catch {
    return {};
  }
}

function tamperJwtPayload(token: string): string {
  const parts = token.split('.');
  const header = parts[0];
  const payload = parts[1];
  const signature = parts[2];
  if (!header || !payload || !signature) {
    return `${token}tampered`;
  }
  const decoded = decodeBase64UrlJson(payload);
  const forged = { ...decoded, sub: 'admin_해커(위조됨)', role: 'SUPER_ADMIN' };
  const forgedPayload = encodeBase64UrlUtf8(JSON.stringify(forged));
  return `${header}.${forgedPayload}.${signature}`;
}

export function Stage2View() {
  const [auth, setAuth] = useState<LoginState | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [singleLog, setSingleLog] = useState<SingleApiLog | null>(null);
  const [raceResult, setRaceResult] = useState<RaceExperimentResult | null>(null);

  useEffect(() => {
    if (!auth) {
      setRemainingMs(0);
      return;
    }
    const tick = () => {
      setRemainingMs(Math.max(0, auth.expiresAtMs - Date.now()));
    };
    tick();
    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [auth]);

  const applyNewTokens = (
    accessToken: string,
    refreshToken: string,
    ttlSec: number,
    decodedHeader?: Record<string, unknown>,
    decodedPayload?: Record<string, unknown>,
  ) => {
    const parts = accessToken.split('.');
    const header = decodedHeader ?? decodeBase64UrlJson(parts[0] ?? '');
    const payload = decodedPayload ?? decodeBase64UrlJson(parts[1] ?? '');
    const expSec = typeof payload.exp === 'number' ? payload.exp : Date.now() / 1000 + ttlSec;
    setAuth({
      accessToken,
      refreshToken,
      expiresInSec: ttlSec,
      expiresAtMs: expSec * 1000,
      decodedHeader: header,
      decodedPayload: payload,
    });
  };

  const handleLogin = async () => {
    setBusy(true);
    setServerError(null);
    setRaceResult(null);
    try {
      const res = await fetch('/api/stage2/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: '정규', accessTtlSec: 3 }),
      });
      const raw: unknown = await res.json();
      const obj = asRecord(raw);
      if (!res.ok || typeof obj.accessToken !== 'string' || typeof obj.refreshToken !== 'string') {
        setServerError('로그인 응답 형식이 올바르지 않습니다.');
        return;
      }
      applyNewTokens(
        obj.accessToken,
        obj.refreshToken,
        typeof obj.expiresInSec === 'number' ? obj.expiresInSec : 3,
        asRecord(obj.decodedHeader),
        asRecord(obj.decodedPayload),
      );
      setSingleLog({
        label: '로그인 완료 (3초 수명 Access Token + 1회용 Refresh Token 발급)',
        endpoint: 'POST /api/stage2/login',
        status: res.status,
        ok: true,
        message: '정규님에게 서명된 JWT와 DB에 등록된 Refresh Token이 발급되었습니다.',
        rawBody: raw,
      });
    } catch {
      setServerError(
        '백엔드 서버(http://localhost:4000)에 연결할 수 없습니다. npm run dev 실행 상태를 확인해주세요.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCallMe = async (tamper: boolean) => {
    if (!auth) return;
    setBusy(true);
    setServerError(null);
    const tokenToSend = tamper ? tamperJwtPayload(auth.accessToken) : auth.accessToken;
    try {
      const res = await fetch('/api/stage2/me', {
        headers: { Authorization: `Bearer ${tokenToSend}` },
      });
      const raw: unknown = await res.json();
      const obj = asRecord(raw);
      const code = typeof obj.code === 'string' ? obj.code : undefined;
      setSingleLog({
        label: tamper
          ? '위조된 Payload 토큰으로 /me 호출 (서명 불일치 테스트)'
          : '정상 발급 토큰으로 /me 호출',
        endpoint: 'GET /api/stage2/me',
        status: res.status,
        ok: res.ok,
        code,
        message: res.ok
          ? `200 OK — 인증 성공! (사용자: ${String(obj.user ?? '정규')}, 남은 시간: ${String(obj.remainingSec ?? 0)}초)`
          : `${res.status} ${code ?? 'UNAUTHORIZED'} — ${String(obj.error ?? '인증 실패')}`,
        rawBody: raw,
      });
    } catch {
      setServerError('/api/stage2/me 호출 중 네트워크 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleNaiveConcurrentRefresh = async () => {
    if (!auth) return;
    setBusy(true);
    setServerError(null);
    const staleRefreshToken = auth.refreshToken;
    try {
      const results = await Promise.all(
        [1, 2, 3, 4, 5].map(async (callerId): Promise<{
          item: ConcurrentCallItem;
          nextAccess?: string;
          nextRefresh?: string;
        }> => {
          const res = await fetch('/api/stage2/refresh', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken: staleRefreshToken, accessTtlSec: 10 }),
          });
          const raw: unknown = await res.json();
          const obj = asRecord(raw);
          const code = typeof obj.code === 'string' ? obj.code : undefined;
          if (res.ok && typeof obj.accessToken === 'string' && typeof obj.refreshToken === 'string') {
            return {
              item: {
                callerId,
                refreshStatus: res.status,
                ok: true,
                detail: '200 OK — 선착순 1등! 새 토큰 발급 및 기존 Refresh Token 폐기',
              },
              nextAccess: obj.accessToken,
              nextRefresh: obj.refreshToken,
            };
          }
          return {
            item: {
              callerId,
              refreshStatus: res.status,
              code,
              ok: false,
              detail: `${res.status} ${code ?? 'ERROR'} — 이미 폐기된 토큰 재사용 감지! 강제 로그아웃 위험`,
            },
          };
        }),
      );

      const winner = results.find((r) => r.nextAccess && r.nextRefresh);
      if (winner?.nextAccess && winner.nextRefresh) {
        applyNewTokens(winner.nextAccess, winner.nextRefresh, 10);
      }

      const items = results.map((r) => r.item);
      const successCount = items.filter((i) => i.ok).length;
      setRaceResult({
        mode: 'naive',
        networkRefreshCalls: 5,
        successCount,
        failCount: items.length - successCount,
        items,
      });
    } catch {
      setServerError('동시 Refresh 실험 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleSingleFlightRefresh = async () => {
    if (!auth) return;
    setBusy(true);
    setServerError(null);
    const currentRefreshToken = auth.refreshToken;

    let networkCalls = 0;
    let inFlightPromise: Promise<{
      status: number;
      accessToken: string | null;
      refreshToken: string | null;
      code?: string;
    }> | null = null;

    const refreshSingleFlight = () => {
      if (!inFlightPromise) {
        networkCalls += 1;
        inFlightPromise = fetch('/api/stage2/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: currentRefreshToken, accessTtlSec: 10 }),
        })
          .then(async (res) => {
            const obj = asRecord(await res.json());
            return {
              status: res.status,
              accessToken: typeof obj.accessToken === 'string' ? obj.accessToken : null,
              refreshToken: typeof obj.refreshToken === 'string' ? obj.refreshToken : null,
              code: typeof obj.code === 'string' ? obj.code : undefined,
            };
          })
          .finally(() => {
            inFlightPromise = null;
          });
      }
      return inFlightPromise;
    };

    try {
      const results = await Promise.all(
        [1, 2, 3, 4, 5].map(async (callerId): Promise<{
          item: ConcurrentCallItem;
          accessToken: string | null;
          refreshToken: string | null;
        }> => {
          const refreshed = await refreshSingleFlight();
          if (!refreshed.accessToken || !refreshed.refreshToken) {
            return {
              item: {
                callerId,
                refreshStatus: refreshed.status,
                code: refreshed.code,
                ok: false,
                detail: `${refreshed.status} ${refreshed.code ?? 'REFRESH_FAILED'} — 먼저 로그인해 새 Refresh Token을 받으세요.`,
              },
              accessToken: null,
              refreshToken: null,
            };
          }

          const meRes = await fetch('/api/stage2/me', {
            headers: { Authorization: `Bearer ${refreshed.accessToken}` },
          });
          const meObj = asRecord(await meRes.json());
          return {
            item: {
              callerId,
              refreshStatus: refreshed.status,
              meStatus: meRes.status,
              ok: meRes.ok,
              detail: meRes.ok
                ? `공유 토큰 수령 → GET /me 200 OK (user=${String(meObj.user ?? '정규')})`
                : `GET /me ${meRes.status} 실패`,
            },
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken,
          };
        }),
      );

      const firstSuccess = results.find((r) => r.accessToken && r.refreshToken);
      if (firstSuccess?.accessToken && firstSuccess.refreshToken) {
        applyNewTokens(firstSuccess.accessToken, firstSuccess.refreshToken, 10);
      }

      const items = results.map((r) => r.item);
      const successCount = items.filter((i) => i.ok).length;
      setRaceResult({
        mode: 'single-flight',
        networkRefreshCalls: networkCalls,
        successCount,
        failCount: items.length - successCount,
        items,
      });
    } catch {
      setServerError('Single-Flight 갱신 실험 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    setServerError(null);
    try {
      await fetch('/api/stage2/reset', { method: 'POST' });
      setAuth(null);
      setSingleLog(null);
      setRaceResult(null);
    } catch {
      setServerError('초기화 요청에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const tokenSegments = auth ? auth.accessToken.split('.') : [];
  const isExpired = auth !== null && remainingMs <= 0;

  return (
    <div>
      <header className="hero">
        <div className="hero-kicker">
          <Sparkles size={14} /> STAGE 2 · 인증·JWT·토큰 동시 갱신 — 놀이공원 팔찌와 1회용 교환권
        </div>
        <h1>왜 로그인했는데 갑자기 튕기고, 토큰 변조는 어떻게 잡을까?</h1>
        <p>
          JWT는 서버가 비밀 도장(HMAC-SHA256)을 찍어주는 신분증입니다. 3초 만에 만료되는 진짜
          JWT를 발급받고, 내용을 몰래 고쳐서 <code>401 INVALID_SIGNATURE</code>를 띄워본 뒤,
          동시 5개 API의 토큰 재발급 참사(<code>TOKEN_REUSE_DETECTED</code>)를 Single-Flight로
          해결해보세요.
        </p>
      </header>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 1 · 초등학생 1분 비유</div>
            <h2 className="section-title">JWT 인증은 "놀이공원 도장 팔찌 + 1회용 재발급 쿠폰"</h2>
          </div>
        </div>
        <div className="metaphor-grid">
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Ticket size={18} />
            </div>
            <div className="metaphor-role">Access Token · JWT</div>
            <h3>유효기간 3초짜리 도장 팔찌</h3>
            <p>
              이름과 만료 시각이 적혀 있어 매표소(DB)에 안 물어봐도 바로 통과됩니다. 대신 짧게
              만료됩니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Lock size={18} />
            </div>
            <div className="metaphor-role">HMAC-SHA256 Signature</div>
            <h3>위조 방지 비밀 도장</h3>
            <p>
              팔찌 글씨를 매직으로 고쳐 <code>admin</code>이라 써도 비밀 도장과 모양이 달라져 바로
              들킵니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <RefreshCw size={18} />
            </div>
            <div className="metaphor-role">Refresh Token Rotation</div>
            <h3>한 번 쓰면 찢는 교환권</h3>
            <p>
              팔찌가 만료되면 교환권으로 새 팔찌를 받습니다. 보안을 위해 한 번 쓴 교환권은 즉시
              폐기됩니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <ShieldCheck size={18} />
            </div>
            <div className="metaphor-role">Single-Flight Promise Queue</div>
            <h3>대표자 1명만 줄 세우기</h3>
            <p>
              친구 5명이 같은 교환권으로 동시에 뛰어가면 4명이 위조범으로 몰립니다. 대표 1명만
              교환해 나눠 쓰면 5명 모두 통과!
            </p>
          </div>
        </div>
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 2 · 직접 눌러서 고장 내보기 (Real JWT + SQLite Rotation)</div>
            <h2 className="section-title">토큰 발급 → 변조 해킹 → 5-Way 동시 갱신 참사 vs Single-Flight</h2>
            <p className="section-subtitle">
              먼저 로그인 버튼으로 실제 HS256 서명 JWT(유효시간 3초)를 발급받은 뒤 아래 실험을
              순서대로 눌러보세요.
            </p>
          </div>
          <button type="button" className="btn sm" disabled={busy} onClick={() => void handleReset()}>
            <RotateCcw size={13} /> 토큰 DB 초기화
          </button>
        </div>

        {serverError && <div className="server-offline">{serverError}</div>}

        <AuthRefreshModelSvg
          raceMode={raceResult?.mode ?? 'idle'}
          successCount={raceResult?.successCount ?? 0}
          failCount={raceResult?.failCount ?? 0}
        />

        <div className="preset-row">
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() => void handleLogin()}
          >
            <KeyRound size={14} /> 🔑 로그인하기 (정규 · Access 3초)
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy || !auth}
            onClick={() => void handleCallMe(false)}
          >
            ✅ 1. 정상 토큰으로 GET /me
          </button>
          <button
            type="button"
            className="btn danger"
            disabled={busy || !auth}
            onClick={() => void handleCallMe(true)}
          >
            <ShieldAlert size={14} /> 💥 2. Payload 변조 후 /me (401 INVALID_SIGNATURE)
          </button>
          <button
            type="button"
            className="btn warn"
            disabled={busy || !auth}
            onClick={() => void handleNaiveConcurrentRefresh()}
          >
            🔥 3. 초보자: 5개 동시 /refresh 폭탄 (4/5 실패)
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={busy || !auth}
            onClick={() => void handleSingleFlightRefresh()}
          >
            🛡️ 4. 시니어: Single-Flight 큐 동시 갱신 (5/5 성공)
          </button>
        </div>

        {auth && (
          <div style={{ marginBottom: '16px' }}>
            <div className={`status-banner ${isExpired ? 'error' : 'ok'}`}>
              <span>
                {isExpired
                  ? '⏰ Access Token이 만료되었습니다! (지금 GET /me를 누르면 401 TOKEN_EXPIRED 확인 가능)'
                  : `🟢 유효한 Access Token 보유 중 — 남은 시간 ${(remainingMs / 1000).toFixed(1)}초`}
              </span>
              <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '12px' }}>
                Refresh: {auth.refreshToken.slice(0, 18)}…
              </span>
            </div>

            <div className="code-panel" style={{ marginBottom: '12px' }}>
              <div className="code-panel-title">
                <span>실제 서명된 JWT 원문 (Header . Payload . Signature)</span>
                <span>HS256</span>
              </div>
              <pre style={{ wordBreak: 'break-all' }}>
                <span style={{ color: '#f472b6' }}>{tokenSegments[0] ?? ''}</span>
                <span style={{ color: '#94a3b8' }}>.</span>
                <span style={{ color: '#a78bfa' }}>{tokenSegments[1] ?? ''}</span>
                <span style={{ color: '#94a3b8' }}>.</span>
                <span style={{ color: '#38bdf8' }}>{tokenSegments[2] ?? ''}</span>
              </pre>
            </div>

            <div className="inspector-grid">
              <div className="code-panel">
                <div className="code-panel-title">
                  <span style={{ color: '#f472b6' }}>Decoded Header</span>
                  <span>알고리즘 정보</span>
                </div>
                <pre>{JSON.stringify(auth.decodedHeader, null, 2)}</pre>
              </div>
              <div className="code-panel">
                <div className="code-panel-title">
                  <span style={{ color: '#a78bfa' }}>Decoded Payload (누구나 읽을 수 있음!)</span>
                  <span>사용자 클레임</span>
                </div>
                <pre>{JSON.stringify(auth.decodedPayload, null, 2)}</pre>
              </div>
            </div>
          </div>
        )}

        {singleLog && (
          <div style={{ marginBottom: '16px' }}>
            <div className={`status-banner ${singleLog.ok ? 'ok' : 'error'}`}>
              <span>{singleLog.message}</span>
              <span>
                {singleLog.endpoint} · HTTP {singleLog.status}
              </span>
            </div>
            <div className="code-panel">
              <div className="code-panel-title">
                <span>{singleLog.label}</span>
                <span>{singleLog.code ?? `HTTP ${singleLog.status}`}</span>
              </div>
              <pre>{JSON.stringify(singleLog.rawBody, null, 2)}</pre>
            </div>
          </div>
        )}

        {raceResult && (
          <div className="table-panel">
            <div className="table-header">
              <span>
                {raceResult.mode === 'naive'
                  ? '🔥 초보자 코드 결과: 5개 요청이 각자 /refresh를 동시 발사'
                  : '🛡️ 시니어 Single-Flight 결과: 5개 요청이 1개의 /refresh Promise를 공유'}
              </span>
              <span
                style={{
                  color: raceResult.failCount === 0 ? 'var(--ok)' : 'var(--err)',
                  fontWeight: 800,
                }}
              >
                실제 /refresh 네트워크 호출 {raceResult.networkRefreshCalls}회 · 성공{' '}
                {raceResult.successCount}/5 · 실패 {raceResult.failCount}/5
              </span>
            </div>
            <table className="db-table">
              <thead>
                <tr>
                  <th>요청자</th>
                  <th>Refresh 상태</th>
                  <th>결과</th>
                  <th>상세 설명</th>
                </tr>
              </thead>
              <tbody>
                {raceResult.items.map((item) => (
                  <tr key={item.callerId}>
                    <td>
                      <code>API #{item.callerId}</code>
                    </td>
                    <td>
                      <span
                        className="pill"
                        style={{
                          background: item.ok ? 'var(--ok-soft)' : 'var(--err-soft)',
                          color: item.ok ? 'var(--ok)' : 'var(--err)',
                          border: `1px solid ${item.ok ? 'var(--ok-border)' : 'var(--err-border)'}`,
                        }}
                      >
                        {item.meStatus ? `Refresh ${item.refreshStatus} → /me ${item.meStatus}` : `HTTP ${item.refreshStatus}`}
                      </span>
                    </td>
                    <td style={{ fontWeight: 700, color: item.ok ? 'var(--ok)' : 'var(--err)' }}>
                      {item.ok ? '성공' : item.code ?? '실패'}
                    </td>
                    <td>{item.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 3 · 비유 ↔ 실제 코드 1:1 해부</div>
            <h2 className="section-title">왼쪽 비유 카드를 누르면 해당하는 백엔드 코드가 빛납니다</h2>
          </div>
        </div>
        <StageAnatomy
          items={STAGE2_ANATOMY}
          codeLines={STAGE2_CODE_LINES}
          ariaLabel="Stage 2 JWT 서명 검증 및 Single-Flight 코드 해부"
        />
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">
              <BookOpen size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              Step 4 · 시니어 체크포인트 (면접 단골 질문)
            </div>
            <h2 className="section-title">Stage 2에서 꼭 짚고 넘어가야 할 3가지 왜(Why)?</h2>
          </div>
        </div>
        <div className="checkpoint-grid">
          {STAGE2_CHECKPOINTS.map((cp) => (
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
