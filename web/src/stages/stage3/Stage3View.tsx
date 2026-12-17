import { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Database,
  FileSearch,
  Gauge,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';

import { StageAnatomy, type AnatomyItem } from '../../components/StageAnatomy';
import { BTreeIndexModelSvg } from '../../components/visuals/BTreeIndexModelSvg';

interface ProductRow {
  id: number;
  sku: string;
  name: string;
  category: string;
  price: number;
}

interface SearchResult {
  indexed: boolean;
  sku: string;
  table: string;
  found: ProductRow | null;
  durationMs: number;
  avgDurationMs: number;
  explainPlan: string[];
  sql: string;
}

const STAGE3_CODE_LINES: string[] = [
  "-- ❌ 1. 인덱스 없는 테이블: 10만 행을 1번부터 끝까지 전부 훑음 (O(N))",
  "CREATE TABLE stage3_products_no_idx (",
  "  id INTEGER PRIMARY KEY, sku TEXT NOT NULL, name TEXT, price INTEGER",
  ");",
  "",
  "-- ✅ 2. B-Tree 인덱스 생성: 정렬된 목차를 만들어 17번 이하 비교로 바로 찾음 (O(log N))",
  "CREATE TABLE stage3_products_with_idx (",
  "  id INTEGER PRIMARY KEY, sku TEXT NOT NULL, name TEXT, price INTEGER",
  ");",
  "CREATE INDEX idx_stage3_sku ON stage3_products_with_idx(sku);",
  "",
  "// 🔍 3. SQLite 실행 계획(EXPLAIN QUERY PLAN)으로 실제 전략 검증",
  "const plan = db.prepare(`EXPLAIN QUERY PLAN SELECT * FROM ${table} WHERE sku = ?`).all(sku);",
  "// 인덱스 없음 → SCAN stage3_products_no_idx",
  "// 인덱스 있음 → SEARCH stage3_products_with_idx USING INDEX idx_stage3_sku (sku=?)",
];

const STAGE3_ANATOMY: AnatomyItem[] = [
  {
    id: 'full-scan',
    tag: '목차 없는 책 (Full Table Scan · O(N))',
    title: '10만 쪽짜리 책에서 단어를 1쪽부터 87,654쪽까지 넘겨 찾는다',
    explanation:
      'sku 컬럼에 인덱스가 없으면 DB는 원하는 값이 어디 있는지 전혀 모릅니다. 결국 테이블의 모든 행을 차례로 읽어 비교하는 SCAN을 수행하므로 데이터가 늘어날수록 선형으로 느려집니다.',
    highlightLines: [1, 2, 3, 4],
  },
  {
    id: 'btree-index',
    tag: '정렬된 색인 목차 (B-Tree Index · O(log N))',
    title: '사전처럼 가나다/번호순 목차를 타면 10만 건도 3~4번 점프로 찾는다',
    explanation:
      'CREATE INDEX로 sku 컬럼의 B-Tree 목차를 만들어 두면, DB는 루트 → 브랜치 → 리프 노드로 몇 번만 내려가 즉시 해당 행의 위치(RowID)를 찾아냅니다.',
    highlightLines: [6, 7, 8, 9, 10],
  },
  {
    id: 'explain-plan',
    tag: 'DB 속마음 X-Ray (EXPLAIN QUERY PLAN)',
    title: '감으로 추측하지 않고 DB가 실제로 인덱스를 탔는지 눈으로 확인한다',
    explanation:
      '실무에서 쿼리가 느릴 때 시니어 백엔드 개발자가 가장 먼저 치는 명령어가 EXPLAIN입니다. 결과에 SCAN(Full Scan)이 뜨면 위험 신호, SEARCH USING INDEX가 뜨면 인덱스가 정상 작동 중입니다.',
    highlightLines: [12, 13, 14, 15],
  },
];

const STAGE3_CHECKPOINTS = [
  {
    title: '인덱스가 그렇게 빠르면 모든 컬럼에 다 인덱스를 걸면 되지 않나요?',
    body: '인덱스는 공짜가 아닙니다! 데이터가 INSERT/UPDATE/DELETE될 때마다 목차(B-Tree)도 함께 정렬·수정해야 하므로 쓰기 속도가 느려지고 디스크·메모리 용량도 추가로 차지합니다.',
  },
  {
    title: '인덱스를 걸었는데도 Full Table Scan이 나는 대표적인 실수는?',
    body: 'WHERE LOWER(sku) = ... 처럼 인덱스 컬럼을 함수로 감싸거나, LIKE "%87654"처럼 앞쪽 와일드카드를 쓰거나, 숫자 컬럼에 문자열을 비교해 암묵적 형변환이 일어나면 인덱스를 못 탑니다.',
  },
  {
    title: '복합 인덱스 (category, price)에서 순서가 왜 중요한가요?',
    body: '전화번호부가 "성 → 이름" 순으로 정렬된 것과 같습니다. 선두 컬럼(category) 조건 없이 뒤쪽 컬럼(price)만으로 검색하면 목차의 정렬 순서를 활용할 수 없어 인덱스가 무력화됩니다(Leftmost Prefix Rule).',
  },
];

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

export function Stage3View() {
  const [rowCount, setRowCount] = useState<number>(0);
  const [seeded, setSeeded] = useState<boolean>(false);
  const [seedDurationMs, setSeedDurationMs] = useState<number | null>(null);
  const [sku, setSku] = useState<string>('SKU-087654');

  const [busySeed, setBusySeed] = useState(false);
  const [busySearch, setBusySearch] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [noIdxResult, setNoIdxResult] = useState<SearchResult | null>(null);
  const [withIdxResult, setWithIdxResult] = useState<SearchResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/stage3/status');
        const obj = asRecord(await res.json());
        if (cancelled) return;
        setRowCount(typeof obj.rowCount === 'number' ? obj.rowCount : 0);
        setSeeded(Boolean(obj.seeded));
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

  const handleSeed = async () => {
    setBusySeed(true);
    setServerError(null);
    try {
      const res = await fetch('/api/stage3/seed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count: 100000 }),
      });
      const obj = asRecord(await res.json());
      if (res.ok) {
        setRowCount(typeof obj.rowCount === 'number' ? obj.rowCount : 100000);
        setSeeded(true);
        setSeedDurationMs(typeof obj.durationMs === 'number' ? obj.durationMs : null);
        setNoIdxResult(null);
        setWithIdxResult(null);
      }
    } catch {
      setServerError('10만 행 적재 요청 중 오류가 발생했습니다.');
    } finally {
      setBusySeed(false);
    }
  };

  const runSingleSearch = async (indexed: boolean): Promise<SearchResult | null> => {
    const qs = new URLSearchParams({ sku: sku.trim(), indexed: String(indexed) }).toString();
    const res = await fetch(`/api/stage3/search?${qs}`);
    const obj = asRecord(await res.json());
    if (!res.ok) return null;

    const foundRaw = obj.found;
    const foundObj = asRecord(foundRaw);
    const found: ProductRow | null =
      foundRaw !== null && typeof foundRaw === 'object' && typeof foundObj.sku === 'string'
        ? {
            id: Number(foundObj.id),
            sku: String(foundObj.sku),
            name: String(foundObj.name),
            category: String(foundObj.category),
            price: Number(foundObj.price),
          }
        : null;

    const explainPlan = Array.isArray(obj.explainPlan)
      ? obj.explainPlan.map((line) => String(line))
      : [];

    return {
      indexed: Boolean(obj.indexed),
      sku: String(obj.sku ?? sku),
      table: String(obj.table ?? ''),
      found,
      durationMs: typeof obj.durationMs === 'number' ? obj.durationMs : 0,
      avgDurationMs: typeof obj.avgDurationMs === 'number' ? obj.avgDurationMs : 0,
      explainPlan,
      sql: String(obj.sql ?? ''),
    };
  };

  const handleSearch = async (mode: 'no-idx' | 'with-idx' | 'both') => {
    setBusySearch(true);
    setServerError(null);
    try {
      if (mode === 'no-idx' || mode === 'both') {
        const res = await runSingleSearch(false);
        if (res) setNoIdxResult(res);
      }
      if (mode === 'with-idx' || mode === 'both') {
        const res = await runSingleSearch(true);
        if (res) setWithIdxResult(res);
      }
    } catch {
      setServerError('검색 요청 중 오류가 발생했습니다.');
    } finally {
      setBusySearch(false);
    }
  };

  const speedup =
    noIdxResult && withIdxResult && withIdxResult.avgDurationMs > 0
      ? Math.round(noIdxResult.avgDurationMs / withIdxResult.avgDurationMs)
      : null;

  const maxBarMs = Math.max(
    noIdxResult?.avgDurationMs ?? 0,
    withIdxResult?.avgDurationMs ?? 0,
    0.1,
  );

  return (
    <div>
      <header className="hero">
        <div className="hero-kicker">
          <Sparkles size={14} /> STAGE 3 · DB 인덱스와 실행 계획 — 목차 없는 책 vs 목차 있는 책
        </div>
        <h1>똑같은 10만 행 테이블인데 왜 인덱스 하나로 100배 이상 빨라질까?</h1>
        <p>
          실제 SQLite DB에 상품 데이터 <strong>100,000행</strong>을 직접 넣고, 인덱스 없는 테이블(
          <code>Full Table Scan</code>)과 B-Tree 인덱스가 걸린 테이블(<code>SEARCH USING INDEX</code>
          )의 실제 밀리초(ms)와 <code>EXPLAIN QUERY PLAN</code>을 눈으로 비교해보세요.
        </p>
      </header>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 1 · 초등학생 1분 비유</div>
            <h2 className="section-title">DB 인덱스는 "두꺼운 백과사전 맨 뒤의 가나다 색인표"</h2>
          </div>
        </div>
        <div className="metaphor-grid">
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Database size={18} />
            </div>
            <div className="metaphor-role">Table · 100,000 Rows</div>
            <h3>10만 페이지짜리 상품 사전</h3>
            <p>
              상품 10만 개가 SQLite 디스크 파일에 들어 있습니다. 1개만 찾아도 데이터가 크면 시간이
              걸립니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <FileSearch size={18} />
            </div>
            <div className="metaphor-role">Full Table Scan · O(N)</div>
            <h3>1쪽부터 끝까지 눈으로 훑기</h3>
            <p>
              목차가 없으면 <code>SKU-087654</code>를 찾기 위해 1번부터 10만 번까지 전부 넘겨봐야
              합니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Zap size={18} />
            </div>
            <div className="metaphor-role">B-Tree Index · O(log N)</div>
            <h3>정렬된 색인 목차 점프</h3>
            <p>
              절반씩 쪼개며 찾아가는 트리 목차가 있으면 10만 건에서도 단 몇 번의 점프로 즉시
              찾습니다.
            </p>
          </div>
          <div className="metaphor-card">
            <div className="metaphor-icon">
              <Gauge size={18} />
            </div>
            <div className="metaphor-role">EXPLAIN QUERY PLAN</div>
            <h3>DB의 검색 전략 X-Ray</h3>
            <p>
              DB가 실제로 목차를 썼는지(<code>SEARCH</code>), 무식하게 다 뒤졌는지(<code>SCAN</code>
              ) 정확히 보여줍니다.
            </p>
          </div>
        </div>
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 2 · 직접 눌러서 고장 내보기 (Real 100,000 SQLite Rows)</div>
            <h2 className="section-title">10만 행 적재 → 인덱스 유무 속도 비교 & EXPLAIN QUERY PLAN</h2>
            <p className="section-subtitle">
              먼저 SQLite에 10만 행을 채운 뒤(약 0.5~1초 소요), 같은 SKU를 두 테이블에서 검색해
              실제 실행 시간과 실행 계획을 비교하세요.
            </p>
          </div>
          <button
            type="button"
            className="btn primary"
            disabled={busySeed || busySearch}
            onClick={() => void handleSeed()}
          >
            <Database size={14} /> {busySeed ? '10만 행 생성 중...' : '100,000행 적재하기 (Seed)'}
          </button>
        </div>

        {serverError && <div className="server-offline">{serverError}</div>}

        <div className={`status-banner ${seeded ? 'ok' : 'error'}`}>
          <span>
            {seeded
              ? `✅ 실제 SQLite 준비 완료: 인덱스 없는 테이블 ${rowCount.toLocaleString()}행 + 인덱스 있는 테이블 ${rowCount.toLocaleString()}행`
              : '⚠️ 아직 10만 행 데이터가 비어 있습니다. 오른쪽 위 "100,000행 적재하기" 버튼을 먼저 눌러주세요!'}
          </span>
          {seedDurationMs !== null && <span>적재 소요: {seedDurationMs}ms</span>}
        </div>

        <BTreeIndexModelSvg
          sku={sku}
          noIdxMs={noIdxResult?.avgDurationMs ?? null}
          withIdxMs={withIdxResult?.avgDurationMs ?? null}
        />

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
            marginBottom: '16px',
          }}
        >
          <div className="field" style={{ minWidth: '200px', flex: '0 1 240px' }}>
            <label htmlFor="stage3-sku-input">검색할 상품 코드 (SKU-000001 ~ SKU-100000)</label>
            <input
              id="stage3-sku-input"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="SKU-087654"
            />
          </div>
          <button
            type="button"
            className="btn danger"
            disabled={busySearch || busySeed || !seeded}
            onClick={() => void handleSearch('no-idx')}
          >
            <Search size={14} /> 🐢 인덱스 없이 검색 (indexed=false)
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={busySearch || busySeed || !seeded}
            onClick={() => void handleSearch('with-idx')}
          >
            <Zap size={14} /> ⚡ B-Tree 인덱스로 검색 (indexed=true)
          </button>
          <button
            type="button"
            className="btn warn"
            disabled={busySearch || busySeed || !seeded}
            onClick={() => void handleSearch('both')}
          >
            <BarChart3 size={14} /> 📊 둘 다 실행해서 속도 비교하기
          </button>
        </div>

        {(noIdxResult || withIdxResult) && (
          <div style={{ marginBottom: '16px' }}>
            {speedup !== null && (
              <div className="status-banner ok">
                <span>
                  🚀 B-Tree 인덱스가 Full Table Scan보다 약 <strong>{speedup.toLocaleString()}배</strong>{' '}
                  더 빠르게 찾았습니다!
                </span>
                <span>
                  {noIdxResult?.avgDurationMs.toFixed(3)}ms → {withIdxResult?.avgDurationMs.toFixed(4)}ms
                </span>
              </div>
            )}

            <div className="table-panel" style={{ marginBottom: '14px' }}>
              <div className="table-header">
                <span>실측 속도 비교 막대 그래프 (5회 평균 ms)</span>
                <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>짧을수록 빠름</span>
              </div>
              <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {noIdxResult && (
                  <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr 100px', gap: '10px', alignItems: 'center' }}>
                    <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--err)' }}>
                      🐢 인덱스 없음 (SCAN)
                    </span>
                    <div style={{ height: '18px', background: 'var(--surface-muted)', borderRadius: '999px', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.max(4, (noIdxResult.avgDurationMs / maxBarMs) * 100)}%`,
                          height: '100%',
                          background: 'var(--err)',
                          borderRadius: '999px',
                        }}
                      />
                    </div>
                    <span style={{ fontSize: '12.5px', fontWeight: 800, textAlign: 'right', color: 'var(--err)' }}>
                      {noIdxResult.avgDurationMs.toFixed(3)} ms
                    </span>
                  </div>
                )}
                {withIdxResult && (
                  <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr 100px', gap: '10px', alignItems: 'center' }}>
                    <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--ok)' }}>
                      ⚡ B-Tree 인덱스
                    </span>
                    <div style={{ height: '18px', background: 'var(--surface-muted)', borderRadius: '999px', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.max(2, (withIdxResult.avgDurationMs / maxBarMs) * 100)}%`,
                          height: '100%',
                          background: 'var(--ok)',
                          borderRadius: '999px',
                        }}
                      />
                    </div>
                    <span style={{ fontSize: '12.5px', fontWeight: 800, textAlign: 'right', color: 'var(--ok)' }}>
                      {withIdxResult.avgDurationMs.toFixed(4)} ms
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="inspector-grid">
              <div className="code-panel">
                <div className="code-panel-title">
                  <span style={{ color: '#fca5a5' }}>🐢 인덱스 없음 · EXPLAIN QUERY PLAN</span>
                  <span>{noIdxResult ? `${noIdxResult.durationMs}ms (avg ${noIdxResult.avgDurationMs}ms)` : '미실행'}</span>
                </div>
                <pre>
                  {noIdxResult
                    ? [
                        `-- SQL: ${noIdxResult.sql}`,
                        `-- PLAN:`,
                        ...noIdxResult.explainPlan.map((line) => `  ${line}`),
                        '',
                        `-- 조회 결과: ${noIdxResult.found ? `${noIdxResult.found.name} (${noIdxResult.found.price.toLocaleString()}원)` : '없음'}`,
                      ].join('\n')
                    : '인덱스 없이 검색 버튼을 눌러보세요.'}
                </pre>
              </div>
              <div className="code-panel">
                <div className="code-panel-title">
                  <span style={{ color: '#6ee7b7' }}>⚡ B-Tree 인덱스 · EXPLAIN QUERY PLAN</span>
                  <span>{withIdxResult ? `${withIdxResult.durationMs}ms (avg ${withIdxResult.avgDurationMs}ms)` : '미실행'}</span>
                </div>
                <pre>
                  {withIdxResult
                    ? [
                        `-- SQL: ${withIdxResult.sql}`,
                        `-- PLAN:`,
                        ...withIdxResult.explainPlan.map((line) => `  ${line}`),
                        '',
                        `-- 조회 결과: ${withIdxResult.found ? `${withIdxResult.found.name} (${withIdxResult.found.price.toLocaleString()}원)` : '없음'}`,
                      ].join('\n')
                    : 'B-Tree 인덱스로 검색 버튼을 눌러보세요.'}
                </pre>
              </div>
            </div>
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
          items={STAGE3_ANATOMY}
          codeLines={STAGE3_CODE_LINES}
          ariaLabel="Stage 3 DB 인덱스 및 EXPLAIN QUERY PLAN 코드 해부"
        />
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">
              <BookOpen size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              Step 4 · 시니어 체크포인트 (면접 단골 질문)
            </div>
            <h2 className="section-title">Stage 3에서 꼭 짚고 넘어가야 할 3가지 왜(Why)?</h2>
          </div>
        </div>
        <div className="checkpoint-grid">
          {STAGE3_CHECKPOINTS.map((cp) => (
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
