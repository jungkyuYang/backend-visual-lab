import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Coins,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';

import { StageAnatomy, type AnatomyItem } from '../../components/StageAnatomy';
import { ConcurrencyTimelineSvg } from '../../components/visuals/ConcurrencyTimelineSvg';

interface AccountState {
  id: number;
  owner: string;
  balance: number;
  version: number;
}

interface WithdrawLogRow {
  id: number;
  mode: string;
  amount: number;
  balance_before: number;
  balance_after: number;
  status: string;
  created_at: string;
}

interface StormAttempt {
  index: number;
  status: number;
  ok: boolean;
  code?: string;
  balanceBefore?: number;
  balanceAfter?: number;
  detail: string;
}

interface StormSummary {
  mode: 'naive' | 'optimistic' | 'atomic';
  successCount: number;
  rejectedCount: number;
  totalDispensed: number;
  finalBalance: number;
  finalVersion: number;
  attempts: StormAttempt[];
}

const STAGE4_CODE_LINES: string[] = [
  "// ❌ 1. 초보자 코드: 읽고 → 기다리고 → 덮어쓰기 (Lost Update 참사!)",
  "const account = db.prepare('SELECT balance FROM accounts WHERE id = 1').get();",
  "if (account.balance < 2000) return c.json({ error: '잔액 부족' }, 409);",
  "await sleep(35); // 동시 요청 10개가 모두 '잔액 10,000원'을 읽고 통과!",
  "db.prepare('UPDATE accounts SET balance = ? WHERE id = 1').run(account.balance - 2000);",
  "",
  "// 🟡 2. 낙관적 락 (Optimistic Lock · CAS): version 번호가 같을 때만 수정",
  "const res = db.prepare(",
  "  'UPDATE accounts SET balance = balance - ?, version = version + 1 WHERE id = 1 AND version = ? AND balance >= ?'",
  ").run(amount, account.version, amount);",
  "if (res.changes === 0) return c.json({ code: 'VERSION_CONFLICT' }, 409);",
  "",
  "// 🛡️ 3. 원자적 트랜잭션 (BEGIN IMMEDIATE + 조건부 차감)",
  "db.exec('BEGIN IMMEDIATE'); // 쓰기 락 획득 — 한 번에 1명씩 줄 서서 실행",
  "const res = db.prepare(",
  "  'UPDATE accounts SET balance = balance - ?, version = version + 1 WHERE id = 1 AND balance >= ?'",
  ").run(amount, amount);",
  "if (res.changes === 0) { db.exec('ROLLBACK'); return c.json({ code: 'INSUFFICIENT_FUNDS' }, 409); }",
  "db.exec('COMMIT');",
];

const STAGE4_ANATOMY: AnatomyItem[] = [
  {
    id: 'naive-lost-update',
    tag: '갱신 분실 (Lost Update 장애)',
    title: '10명이 동시에 "잔액 10,000원"을 보고 각자 8,000원으로 덮어쓴다',
    explanation:
      'SELECT로 읽은 시점과 UPDATE로 쓰는 시점 사이에 틈(await)이 있으면 10개 요청이 모두 "잔액 충분!"으로 통과합니다. 결국 20,000원이 출금됐는데 장부 잔액은 8,000원으로 남아 은행이 파산합니다.',
    highlightLines: [1, 2, 3, 4, 5],
  },
  {
    id: 'optimistic-lock',
    tag: '낙관적 락 (Version CAS)',
    title: '"내가 읽었을 때 버전(v1) 그대로일 때만 수정해줘!"',
    explanation:
      'WHERE version = ? 조건을 걸면 1등 요청이 버전을 v2로 올리는 순간, 나머지 동시 요청들은 변경된 행이 0건(changes === 0)이 되어 409 VERSION_CONFLICT로 안전하게 튕겨 나갑니다.',
    highlightLines: [7, 8, 9, 10, 11],
  },
  {
    id: 'atomic-tx',
    tag: '원자적 트랜잭션 (BEGIN IMMEDIATE)',
    title: 'DB 안에서 잔액 확인과 차감을 쪼갤 수 없는 1덩어리로 실행한다',
    explanation:
      'BEGIN IMMEDIATE로 쓰기 락을 잡고 SQL 안에서 직접 balance = balance - ? WHERE balance >= ?를 실행하면 10개 요청이 들어와도 정확히 5건(10,000원)만 성공하고 5건은 409로 거절되어 잔액이 정확히 0원이 됩니다.',
    highlightLines: [13, 14, 15, 16, 17, 18, 19],
  },
];

const STAGE4_CHECKPOINTS = [
  {
    title: '낙관적 락(Optimistic)과 비관적 락(Pessimistic/FOR UPDATE)은 언제 구분해서 쓰나요?',
    body: '충돌이 드문 게시글 수정·프로필 편집은 DB 락을 잡지 않는 낙관적 락(version 컬럼)이 유리합니다. 반대로 선착순 쿠폰·재고·계좌 출금처럼 충돌이 극심한 곳은 비관적 락이나 원자적 조건부 UPDATE가 재시도 폭풍을 막아줍니다.',
  },
  {
    title: '트랜잭션(ACID)에서 Atomicity(원자성)와 Isolation(격리성)의 차이는?',
    body: '원자성은 "송금 출금 + 입금이 둘 다 성공하거나 둘 다 취소(Rollback)"되는 성질이고, 격리성은 "동시에 실행되는 두 트랜잭션이 서로의 중간 계산을 훔쳐보거나 덮어쓰지 못하게 막는 성질"입니다.',
  },
  {
    title: '왜 JavaScript에서 balance - amount를 계산하지 않고 SQL에서 balance = balance - ?를 쓰나요?',
    body: '애플리케이션 메모리로 값을 꺼내 계산한 뒤 SET balance = 8000처럼 절대값으로 덮어쓰면 동시 요청의 변화를 덮어써버립니다. DB 엔진 내부에서 상대값 차감 + WHERE balance >= ? 조건을 걸면 단일 원자 연산으로 보호됩니다.',
  },
];

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function parseAccount(raw: unknown): AccountState | null {
  const obj = asRecord(raw);
  if (typeof obj.balance !== 'number') return null;
  return {
    id: Number(obj.id ?? 1),
    owner: String(obj.owner ?? '정규'),
    balance: Number(obj.balance),
    version: Number(obj.version ?? 1),
  };
}

function parseLogs(raw: unknown): WithdrawLogRow[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const r = asRecord(item);
    return {
      id: Number(r.id ?? 0),
      mode: String(r.mode ?? ''),
      amount: Number(r.amount ?? 0),
      balance_before: Number(r.balance_before ?? 0),
      balance_after: Number(r.balance_after ?? 0),
      status: String(r.status ?? ''),
      created_at: String(r.created_at ?? ''),
    };
  });
}

export function Stage4View() {
  const [account, setAccount] = useState<AccountState | null>(null);
  const [logs, setLogs] = useState<WithdrawLogRow[]>([]);
  const [summary, setSummary] = useState<StormSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/stage4/account');
        const obj = asRecord(await res.json());
        if (cancelled) return;
        setAccount(parseAccount(obj.account));
        setLogs(parseLogs(obj.logs));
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
      const res = await fetch('/api/stage4/reset', { method: 'POST' });
      const obj = asRecord(await res.json());
      setAccount(parseAccount(obj.account));
      setLogs(parseLogs(obj.logs));
      setSummary(null);
    } catch {
      setServerError('계좌 초기화에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const runWithdrawStorm = async (mode: 'naive' | 'optimistic' | 'atomic') => {
    setBusy(true);
    setServerError(null);
    const endpoint = `/api/stage4/withdraw/${mode}`;
    const amountPerReq = 2000;
    const concurrency = 10;

    try {
      // 공정한 비교를 위해 매 실험 시작 전 정확히 10,000원으로 초기화
      await fetch('/api/stage4/reset', { method: 'POST' });

      const attempts = await Promise.all(
        Array.from({ length: concurrency }, (_, idx) => idx + 1).map(
          async (index): Promise<StormAttempt> => {
            const res = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ amount: amountPerReq }),
            });
            const obj = asRecord(await res.json());
            const code = typeof obj.code === 'string' ? obj.code : undefined;
            if (res.ok) {
              const before = typeof obj.balanceBefore === 'number' ? obj.balanceBefore : undefined;
              const after = typeof obj.balanceAfter === 'number' ? obj.balanceAfter : undefined;
              return {
                index,
                status: res.status,
                ok: true,
                balanceBefore: before,
                balanceAfter: after,
                detail: `200 OK · ${before?.toLocaleString() ?? '?'}원 → ${after?.toLocaleString() ?? '?'}원`,
              };
            }
            return {
              index,
              status: res.status,
              ok: false,
              code,
              detail: `${res.status} ${code ?? 'REJECTED'} · ${String(obj.error ?? '출금 거절')}`,
            };
          },
        ),
      );

      const latestRes = await fetch('/api/stage4/account');
      const latestObj = asRecord(await latestRes.json());
      const latestAccount = parseAccount(latestObj.account);
      const latestLogs = parseLogs(latestObj.logs);
      setAccount(latestAccount);
      setLogs(latestLogs);

      const successCount = attempts.filter((a) => a.ok).length;
      setSummary({
        mode,
        successCount,
        rejectedCount: concurrency - successCount,
        totalDispensed: successCount * amountPerReq,
        finalBalance: latestAccount?.balance ?? 0,
        finalVersion: latestAccount?.version ?? 1,
        attempts,
      });
    } catch {
      setServerError('동시 출금 실험 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const isDisaster = summary !== null && summary.totalDispensed > 10000;

  return (
    <div>
      <header className="hero">
        <div className="hero-kicker">
          <Sparkles size={14} /> STAGE 4 · 동시성 제어 & 트랜잭션 락 — ATM 10대에서 동시에 출금하기
        </div>
        <h1>잔액 10,000원 통장에서 어떻게 20,000원이 출금될 수 있을까?</h1>
        <p>
          <strong>10,000원</strong>이 들어있는 진짜 SQLite 계좌에 <strong>2,000원 출금 요청 10건(총 20,000원)</strong>을
          동시에 쏘아봅니다. 초보자 코드에서 벌어지는 갱신 분실(<code>Lost Update</code>) 참사와,
          낙관적 락(<code>version</code>)·원자적 트랜잭션(<code>BEGIN IMMEDIATE</code>)의 완벽한
          방어를 직접 비교해보세요.
        </p>
      </header>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 1 · 초등학생 1분 비유</div>
            <h2 className="section-title">동시 출금 사고는 "ATM 10대가 동시에 같은 통장 숫자를 읽을 때" 터집니다</h2>
          </div>
        </div>
        <div className="metaphor-grid">
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Wallet size={18} />
            </div>
            <div className="metaphor-role">Shared Account · 공유 자원</div>
            <h3>10,000원짜리 통장 1개</h3>
            <p>
              2,000원씩 뽑으면 최대 5번(10,000원)까지만 출금되어야 정상입니다. 6번째부터는 반드시
              막아야 합니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <AlertTriangle size={18} />
            </div>
            <div className="metaphor-role">Lost Update · 초보자 코드</div>
            <h3>10명이 동시에 "10,000원 있네!"</h3>
            <p>
              읽기와 쓰기 사이 잠깐의 틈 때문에 10명 모두 출금에 성공해 20,000원을 가져가고, 잔액은
              8,000원으로 덮어써집니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Coins size={18} />
            </div>
            <div className="metaphor-role">Optimistic Lock · 낙관적 락</div>
            <h3>버전 번호(v1) 확인 후 수정</h3>
            <p>
              "내가 본 버전 v1이 맞을 때만 차감!" 1등만 성공해 v2로 올리고, 동시에 온 나머지는
              <code>409 CONFLICT</code>로 막습니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Lock size={18} />
            </div>
            <div className="metaphor-role">Atomic TX · 원자적 트랜잭션</div>
            <h3>문 잠그고 한 줄로 차감</h3>
            <p>
              <code>BEGIN IMMEDIATE</code>로 줄을 세워 잔액 확인과 차감을 동시에 실행! 정확히 5건
              성공 + 5건 거절 + 잔액 0원!
            </p>
          </div>
        </div>
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 2 · 직접 눌러서 고장 내보기 (Real SQLite Concurrency Storm)</div>
            <h2 className="section-title">10,000원 통장에 2,000원 출금 × 10건 동시 폭격 실험</h2>
            <p className="section-subtitle">
              아래 버튼을 누르면 10,000원으로 자동 초기화한 뒤 10개의 <code>POST</code> 요청을
              <code>Promise.all</code>로 동시에 발사합니다.
            </p>
          </div>
          <button type="button" className="btn sm" disabled={busy} onClick={() => void handleReset()}>
            <RotateCcw size={13} /> 10,000원 초기화
          </button>
        </div>

        <ConcurrencyTimelineSvg
          mode={summary?.mode ?? null}
          balance={account?.balance ?? 10000}
          successCount={summary?.successCount ?? 0}
          rejectedCount={summary?.rejectedCount ?? 0}
          totalDispensed={summary?.totalDispensed ?? 0}
        />

        {serverError && <div className="server-offline">{serverError}</div>}

        <div className="preset-row">
          <button
            type="button"
            className="btn danger"
            disabled={busy}
            onClick={() => void runWithdrawStorm('naive')}
          >
            💥 초보자 코드에 동시 출금 10건 (/withdraw/naive)
          </button>
          <button
            type="button"
            className="btn warn"
            disabled={busy}
            onClick={() => void runWithdrawStorm('optimistic')}
          >
            🟡 낙관적 락으로 동시 출금 10건 (/withdraw/optimistic)
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() => void runWithdrawStorm('atomic')}
          >
            <ShieldCheck size={14} /> 🛡️ 원자적 트랜잭션으로 동시 출금 10건 (/withdraw/atomic)
          </button>
        </div>

        {summary && (
          <div className={`status-banner ${isDisaster ? 'error' : 'ok'}`}>
            <span>
              {isDisaster
                ? `🚨 Lost Update 대참사! 10,000원 계좌에서 ${summary.successCount}건 성공 = 총 ${summary.totalDispensed.toLocaleString()}원이 출금됐는데 DB 잔액은 ${summary.finalBalance.toLocaleString()}원입니다!`
                : summary.mode === 'optimistic'
                  ? `🟡 낙관적 락 방어 성공! ${summary.successCount}건 성공(${summary.totalDispensed.toLocaleString()}원 출금), ${summary.rejectedCount}건은 409 VERSION_CONFLICT로 안전 차단! (최종 잔액 ${summary.finalBalance.toLocaleString()}원)`
                  : `🛡️ 원자적 트랜잭션 완벽 방어! 정확히 ${summary.successCount}건 성공(${summary.totalDispensed.toLocaleString()}원) + ${summary.rejectedCount}건 409 거절 → 최종 잔액 ${summary.finalBalance.toLocaleString()}원!`}
            </span>
            <span>version: v{summary.finalVersion}</span>
          </div>
        )}

        <div className="inspector-grid" style={{ marginBottom: '16px' }}>
          <div className="table-panel">
            <div className="table-header">
              <span>실제 SQLite 계좌 상태 (stage4_accounts)</span>
              <span style={{ color: 'var(--brand)' }}>예금주: {account?.owner ?? '정규'}</span>
            </div>
            <div style={{ padding: '18px' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                  marginBottom: summary ? '14px' : 0,
                }}
              >
                <div
                  style={{
                    padding: '14px',
                    borderRadius: 'var(--radius-md)',
                    background: isDisaster ? 'var(--err-soft)' : 'var(--brand-soft)',
                    border: `1px solid ${isDisaster ? 'var(--err-border)' : 'var(--brand-border)'}`,
                  }}
                >
                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--ink-sub)' }}>
                    현재 DB 잔액 (balance)
                  </div>
                  <div
                    style={{
                      fontSize: '22px',
                      fontWeight: 800,
                      whiteSpace: 'nowrap',
                      color: isDisaster ? 'var(--err)' : 'var(--ink)',
                      marginTop: '4px',
                    }}
                  >
                    {(account?.balance ?? 0).toLocaleString()}원
                  </div>
                </div>
                <div
                  style={{
                    padding: '14px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--surface-muted)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--ink-sub)' }}>
                    낙관적 락 버전 (version)
                  </div>
                  <div style={{ fontSize: '26px', fontWeight: 800, marginTop: '4px' }}>
                    v{account?.version ?? 1}
                  </div>
                </div>
              </div>

              {summary && (
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 800, marginBottom: '8px', color: 'var(--ink-sub)' }}>
                    동시 요청 10건 실시간 응답 (2,000원 × 10 = 20,000원 시도)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px' }}>
                    {summary.attempts.map((a) => (
                      <div
                        key={a.index}
                        style={{
                          padding: '7px 9px',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          background: a.ok
                            ? isDisaster
                              ? 'var(--err-soft)'
                              : 'var(--ok-soft)'
                            : 'var(--surface-muted)',
                          border: `1px solid ${
                            a.ok
                              ? isDisaster
                                ? 'var(--err-border)'
                                : 'var(--ok-border)'
                              : 'var(--border)'
                          }`,
                          color: a.ok ? (isDisaster ? '#991b1b' : '#065f46') : 'var(--ink-sub)',
                        }}
                      >
                        #{a.index} · {a.ok ? '200 성공' : `${a.status} ${a.code ?? '거절'}`}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="table-panel">
            <div className="table-header">
              <span>실제 SQLite 출금 로그: stage4_withdraw_logs ({logs.length}건)</span>
              <span style={{ fontWeight: 500, color: 'var(--ink-muted)' }}>최신순</span>
            </div>
            <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
              <table className="db-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>모드</th>
                    <th>출금액</th>
                    <th>전 → 후</th>
                    <th>결과</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                        아직 출금 기록이 없습니다. 위 동시 출금 버튼을 눌러보세요.
                      </td>
                    </tr>
                  ) : (
                    logs.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <code>#{row.id}</code>
                        </td>
                        <td>
                          <code>{row.mode}</code>
                        </td>
                        <td>{row.amount.toLocaleString()}원</td>
                        <td>
                          {row.balance_before.toLocaleString()} → {row.balance_after.toLocaleString()}
                        </td>
                        <td>
                          <span
                            className="pill"
                            style={{
                              background:
                                row.status === 'SUCCESS' ? 'var(--ok-soft)' : 'var(--err-soft)',
                              color: row.status === 'SUCCESS' ? 'var(--ok)' : 'var(--err)',
                              border: `1px solid ${
                                row.status === 'SUCCESS' ? 'var(--ok-border)' : 'var(--err-border)'
                              }`,
                            }}
                          >
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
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
          items={STAGE4_ANATOMY}
          codeLines={STAGE4_CODE_LINES}
          ariaLabel="Stage 4 트랜잭션 및 락 코드 해부"
        />
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">
              <BookOpen size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              Step 4 · 시니어 체크포인트 (면접 단골 질문)
            </div>
            <h2 className="section-title">Stage 4에서 꼭 짚고 넘어가야 할 3가지 왜(Why)?</h2>
          </div>
        </div>
        <div className="checkpoint-grid">
          {STAGE4_CHECKPOINTS.map((cp) => (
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
