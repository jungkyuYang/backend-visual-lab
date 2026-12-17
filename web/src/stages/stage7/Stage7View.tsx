import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  BookOpen,
  ChefHat,
  Cpu,
  Database,
  Layers,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';

import { StageAnatomy, type AnatomyItem } from '../../components/StageAnatomy';

type StorageDriver = 'sqlite' | 'memory';

interface CouponRecord {
  id: number;
  code: string;
  userId: string;
  discountPercent: number;
  minOrderAmount: number;
  storage: StorageDriver;
  createdAt: string;
}

interface LayerTraceEntry {
  layer: 'middleware' | 'controller' | 'service' | 'repository';
  title: string;
  metaphor: string;
  responsibility: string;
  doesNotKnow: string;
  durationMs: number;
  status: 'ok' | 'error' | 'skipped';
  detail: string;
}

interface Stage7ApiResponse {
  ok: boolean;
  code?: string;
  error?: string;
  storage?: StorageDriver;
  storageLabel?: string;
  coupon?: CouponRecord;
  coupons?: CouponRecord[];
  requestId?: string;
  totalMs?: number;
  layerTrace?: LayerTraceEntry[];
}

const STAGE7_CODE_LINES: string[] = [
  '// 1. types.ts — 저장소 경계 계약 (인터페이스)',
  'export interface CouponRepository {',
  '  findByCode(code: string): CouponRecord | null;',
  '  save(input: CreateCouponInput): CouponRecord;',
  '}',
  '',
  '// 2. service.ts — 순수 비즈니스 로직 (HTTP도 SQLite도 모름!)',
  'export class CouponService {',
  '  constructor(private readonly repo: CouponRepository) {}',
  '  issueCoupon(input: CreateCouponInput) {',
  '    if (input.discountPercent < 5 || input.discountPercent > 50)',
  '      throw new DomainRuleError("INVALID_DISCOUNT_RANGE", 400);',
  '    if (this.repo.findByCode(input.code))',
  '      throw new DomainRuleError("DUPLICATE_COUPON_CODE", 409);',
  '    return this.repo.save(input);',
  '  }',
  '}',
  '',
  '// 3. index.ts — 의존성 주입(DI): 저장소만 플러그처럼 교체!',
  'const prodService = new CouponService(new SqliteCouponRepository(db));',
  'const testService = new CouponService(new InMemoryCouponRepository());',
];

const STAGE7_ANATOMY: AnatomyItem[] = [
  {
    id: 'interface',
    tag: '경계 계약 (Repository Interface)',
    title: '주방 셰프(Service)와 창고(DB) 사이의 "약속서"',
    explanation:
      'Service는 "findByCode와 save 기능만 있으면 된다"고 약속서(인터페이스)에만 의존합니다. 창고가 SQLite든 PostgreSQL이든 메모리든 상관없습니다.',
    highlightLines: [1, 2, 3, 4, 5],
  },
  {
    id: 'service',
    tag: '순수 비즈니스 계층 (Service)',
    title: 'HTTP·SQL이 전혀 섞이지 않은 순수 규칙 코드',
    explanation:
      '할인율 5~50% 제한, 중복 쿠폰 차단 같은 회사의 핵심 규칙이 여기 모입니다. Hono나 SQL 문법이 없어서 코드가 읽기 쉽고 1ms 단위 테스트가 가능합니다.',
    highlightLines: [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
  },
  {
    id: 'di',
    tag: '의존성 주입 (DI · Composition Root)',
    title: 'Service 코드 0줄 수정으로 SQLite ↔ In-Memory 즉시 교체!',
    explanation:
      '운영할 때는 SqliteCouponRepository를 꽂고, 테스트나 실험할 때는 InMemoryCouponRepository를 꽂습니다. 이것이 백엔드에서 DI를 쓰는 진짜 이유입니다.',
    highlightLines: [19, 20, 21],
  },
];

const STAGE7_CHECKPOINTS = [
  {
    title: '한 파일에 다 짜면 실제로 뭐가 망가지나요?',
    body: '할인 정책을 바꿀 때 SQL 쿼리와 HTTP 응답 코드가 뒤섞여 실수가 터지고, 테스트 한 번 돌릴 때마다 실제 DB를 띄워야 해서 속도가 100배 느려집니다.',
  },
  {
    title: 'Controller는 왜 얇게(Thin Controller) 유지하나요?',
    body: 'Controller에 비즈니스 계산을 넣으면 같은 규칙을 CLI 배치나 웹훅에서 재사용할 수 없습니다. Controller는 "HTTP 번역기" 역할만 해야 합니다.',
  },
  {
    title: '그럼 아주 작은 프로젝트도 무조건 4계층으로 쪼개야 하나요?',
    body: '아닙니다! 단순 CRUD 1~2개짜리 프로토타입에 과한 추상화는 오히려 오버엔지니어링입니다. "비즈니스 규칙이 복잡해지거나, 저장소/테스트 격리가 필요할 때" 분리하는 것이 시니어의 기준입니다.',
  },
];

export function Stage7View() {
  const [storage, setStorage] = useState<StorageDriver>('sqlite');
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [layerTrace, setLayerTrace] = useState<LayerTraceEntry[]>([]);
  const [banner, setBanner] = useState<{ ok: boolean; text: string; meta: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [code, setCode] = useState('WELCOME15');
  const [discountPercent, setDiscountPercent] = useState('15');
  const [minOrderAmount, setMinOrderAmount] = useState('10000');

  const fetchCoupons = useCallback(async (driver: StorageDriver) => {
    setBusy(true);
    setServerError(null);
    try {
      const res = await fetch(`/api/stage7/coupons?storage=${driver}`);
      const json = (await res.json()) as Stage7ApiResponse;
      if (json.coupons) setCoupons(json.coupons);
      if (json.layerTrace) setLayerTrace(json.layerTrace);
      setBanner({
        ok: json.ok,
        text: `${json.storageLabel ?? driver} 에서 쿠폰 목록 ${(json.coupons ?? []).length}건을 조회했습니다.`,
        meta: `GET /api/stage7/coupons?storage=${driver} · ${json.totalMs ?? 0}ms`,
      });
    } catch {
      setServerError('백엔드 서버(http://localhost:4000)에 연결할 수 없습니다.');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void fetchCoupons(storage);
  }, [storage, fetchCoupons]);

  const issueCoupon = async (payload: {
    code: string;
    discountPercent: number;
    minOrderAmount: number;
    storage: StorageDriver;
  }) => {
    setBusy(true);
    setServerError(null);
    try {
      const res = await fetch('/api/stage7/coupons/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, userId: '정규' }),
      });
      const json = (await res.json()) as Stage7ApiResponse;
      if (json.coupons) setCoupons(json.coupons);
      if (json.layerTrace) setLayerTrace(json.layerTrace);
      setBanner({
        ok: res.ok,
        text: res.ok
          ? `201 Created — "${json.coupon?.code}" 쿠폰이 [${json.storageLabel}]에 저장되었습니다.`
          : `${res.status} 차단 — ${json.error ?? '요청이 거절되었습니다.'}`,
        meta: `storage=${payload.storage} · X-Request-Id=${json.requestId ?? '-'} · ${json.totalMs ?? 0}ms`,
      });
    } catch {
      setServerError('백엔드 서버(http://localhost:4000)에 연결할 수 없습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void issueCoupon({
      code,
      discountPercent: Number(discountPercent),
      minOrderAmount: Number(minOrderAmount),
      storage,
    });
  };

  const handleReset = async () => {
    setBusy(true);
    try {
      await fetch('/api/stage7/reset', { method: 'POST' });
      await fetchCoupons(storage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <header className="hero">
        <div className="hero-kicker">
          <Sparkles size={14} /> STAGE 7 · 백엔드 코드 아키텍처 — 왜 파일을 4계층으로 쪼개고 DI를 쓸까?
        </div>
        <h1>한 파일에 다 짜면 안 되나요? (4계층 분리 & 의존성 주입)</h1>
        <p>
          실무 백엔드 코드를 열면 <code>middleware</code> · <code>controller</code> ·{' '}
          <code>service</code> · <code>repository</code> 폴더가 보입니다. 이 Stage의 실제 백엔드
          코드 자체가 4계층으로 분리되어 있으며, <strong>Service 코드는 단 1줄도 안 바꾸고
          SQLite ↔ In-Memory 저장소를 실시간으로 갈아끼우는 DI</strong>를 직접 체험합니다.
        </p>
      </header>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 1 · 초등학생 1분 비유 (스파게티 vs 4계층 레스토랑)</div>
            <h2 className="section-title">1인 분식집에서 대형 레스토랑으로: 역할을 나누는 이유</h2>
          </div>
        </div>

        <div className="compare-arch-grid">
          <div className="compare-box bad">
            <div className="compare-box-badge bad">🍝 스파게티 코드 (1파일 짬뽕)</div>
            <h4>한 파일에 HTTP · 규칙 · SQL이 전부 뒤엉킴</h4>
            <p>
              혼자 문 열고, 주문받고, 할인 계산하고, 장부(SQL)까지 한 함수에 다 적습니다. 장부를
              SQLite에서 PostgreSQL로 바꾸려면 <strong>할인 규칙 코드까지 전부 뜯어고쳐야</strong>{' '}
              합니다.
            </p>
            <div className="spaghetti-box">
              <span>HTTP 파싱</span> ↔ <span>할인율 계산</span> ↔ <span>SQL INSERT</span> ↔{' '}
              <span>에러 응답</span>
            </div>
          </div>

          <div className="compare-box good">
            <div className="compare-box-badge good">🏛️ 4계층 분리 + DI (실제 Stage 7 코드)</div>
            <h4>단방향 흐름: 각 층은 자기 일만 알고, 아래층 내부는 모릅니다</h4>
            <div className="layer-stack-mini">
              <div className="layer-pill">
                <ShieldCheck size={14} /> <strong>1. Middleware</strong> · 요청 ID · 시간 측정
              </div>
              <ArrowDown size={14} className="layer-arrow" />
              <div className="layer-pill">
                <UserCheck size={14} /> <strong>2. Controller</strong> · HTTP 파싱 & 상태코드 번역
              </div>
              <ArrowDown size={14} className="layer-arrow" />
              <div className="layer-pill highlight">
                <ChefHat size={14} /> <strong>3. Service</strong> · 순수 비즈니스 규칙 (DB 몰라도 됨!)
              </div>
              <ArrowDown size={14} className="layer-arrow" />
              <div className={`layer-pill adapter ${storage}`}>
                {storage === 'sqlite' ? <Database size={14} /> : <Cpu size={14} />}{' '}
                <strong>4. Repository 어댑터</strong> · 현재 연결:{' '}
                <code>{storage === 'sqlite' ? 'SQLite DB' : 'In-Memory Map'}</code>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">
              Step 2 · 실시간 DI 저장소 교체 실험 (Service 코드 0줄 변경!)
            </div>
            <h2 className="section-title">저장소 플러그만 바꿔 끼우고 4계층 통과 흐름 관찰하기</h2>
            <p className="section-subtitle">
              아래 토글로 저장소 어댑터만 바꾸고 같은 요청을 보내보세요.{' '}
              <code>CouponService</code> 코드는 100% 동일한데 저장되는 창고만 바뀝니다.
            </p>
          </div>
          <button type="button" className="btn sm" disabled={busy} onClick={() => void handleReset()}>
            <RotateCcw size={13} /> 양쪽 저장소 초기화
          </button>
        </div>

        {serverError && <div className="server-offline">{serverError}</div>}

        <div className="storage-toggle-bar">
          <span style={{ fontSize: '13px', fontWeight: 800, color: 'var(--ink-sub)' }}>
            🔌 DI Repository 어댑터 선택:
          </span>
          <button
            type="button"
            className={`btn ${storage === 'sqlite' ? 'primary' : ''}`}
            disabled={busy}
            onClick={() => setStorage('sqlite')}
          >
            <Database size={14} /> SQLite 파일 DB (운영용)
          </button>
          <button
            type="button"
            className={`btn ${storage === 'memory' ? 'primary' : ''}`}
            disabled={busy}
            onClick={() => setStorage('memory')}
          >
            <Cpu size={14} /> In-Memory Map (1ms 단위테스트용)
          </button>
        </div>

        <div className="preset-row">
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() =>
              void issueCoupon({
                code: `SAVE${Math.floor(100 + Math.random() * 899)}`,
                discountPercent: 20,
                minOrderAmount: 10000,
                storage,
              })
            }
          >
            ✅ 정상 쿠폰 발급 (4계층 전체 통과 → 201)
          </button>
          <button
            type="button"
            className="btn danger"
            disabled={busy}
            onClick={() =>
              void issueCoupon({
                code: 'OVER80',
                discountPercent: 80,
                minOrderAmount: 10000,
                storage,
              })
            }
          >
            💥 할인율 80% 규칙 위반 (Service 차단 · DB 호출 0회 → 400)
          </button>
          <button
            type="button"
            className="btn warn"
            disabled={busy}
            onClick={() =>
              void issueCoupon({
                code: coupons[0]?.code ?? 'WELCOME15',
                discountPercent: 15,
                minOrderAmount: 10000,
                storage,
              })
            }
          >
            🔁 중복 쿠폰 코드 재발급 시도 (409 Conflict)
          </button>
        </div>

        <form className="order-form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="coupon-code">쿠폰 코드</label>
            <input
              id="coupon-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="WELCOME15"
            />
          </div>
          <div className="field">
            <label htmlFor="coupon-discount">할인율 (5~50%)</label>
            <input
              id="coupon-discount"
              type="number"
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="coupon-min">최소 주문 (5000원+)</label>
            <input
              id="coupon-min"
              type="number"
              value={minOrderAmount}
              onChange={(e) => setMinOrderAmount(e.target.value)}
            />
          </div>
          <button type="submit" className="btn primary" disabled={busy}>
            현재 어댑터로 발급
          </button>
        </form>

        {banner && (
          <div className={`status-banner ${banner.ok ? 'ok' : 'error'}`}>
            <span>{banner.text}</span>
            <span>{banner.meta}</span>
          </div>
        )}

        <div className="pipeline" role="region" aria-label="4계층 실행 흐름">
          {layerTrace.map((entry) => (
            <div key={entry.layer} className={`pipe-node ${entry.status}`}>
              <div className="pipe-label">{entry.title}</div>
              <p className="pipe-metaphor">{entry.metaphor}</p>
              <div style={{ fontSize: '11.5px', color: 'var(--ink-sub)', marginBottom: '6px' }}>
                <div>
                  <strong>책임:</strong> {entry.responsibility}
                </div>
                <div>
                  <strong>모르는 것:</strong> {entry.doesNotKnow}
                </div>
              </div>
              <div className="pipe-detail">
                {entry.detail} ({entry.durationMs}ms)
              </div>
            </div>
          ))}
        </div>

        <div className="table-panel">
          <div className="table-header">
            <span>
              <Layers size={13} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
              현재 연결된 저장소({storage === 'sqlite' ? 'SQLite 파일 DB' : 'In-Memory Map'}) 쿠폰
              목록 ({coupons.length}건)
            </span>
            <span style={{ fontWeight: 500, color: 'var(--ink-muted)' }}>
              {storage === 'sqlite' ? 'stage7_coupons (디스크 영구 저장)' : 'Map<string, Coupon> (메모리)'}
            </span>
          </div>
          <table className="db-table">
            <thead>
              <tr>
                <th>id</th>
                <th>code</th>
                <th>할인율</th>
                <th>최소주문</th>
                <th>저장소 어댑터</th>
              </tr>
            </thead>
            <tbody>
              {coupons.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                    이 저장소에 아직 발급된 쿠폰이 없습니다. 위 버튼을 눌러 발급해보세요.
                  </td>
                </tr>
              ) : (
                coupons.map((c) => (
                  <tr key={`${c.storage}-${c.id}`}>
                    <td>
                      <code>#{c.id}</code>
                    </td>
                    <td>
                      <strong>{c.code}</strong>
                    </td>
                    <td>{c.discountPercent}%</td>
                    <td>{c.minOrderAmount.toLocaleString()}원</td>
                    <td>
                      <span className={`pill ${c.storage === 'sqlite' ? 'live' : 'soon'}`}>
                        {c.storage}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">Step 3 · 비유 ↔ 실제 코드 1:1 해부</div>
            <h2 className="section-title">계층 분리와 DI(의존성 주입)의 핵심 20줄</h2>
          </div>
        </div>
        <StageAnatomy
          items={STAGE7_ANATOMY}
          codeLines={STAGE7_CODE_LINES}
          ariaLabel="Stage 7 계층 분리와 DI 코드 해부"
        />
      </section>

      <section className="section-card">
        <div className="section-head">
          <div>
            <div className="section-step">
              <BookOpen size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              Step 4 · 시니어 체크포인트 (과설계 vs 적정 분리)
            </div>
            <h2 className="section-title">시니어가 계층 분리를 판단하는 3가지 기준</h2>
          </div>
        </div>
        <div className="checkpoint-grid">
          {STAGE7_CHECKPOINTS.map((cp) => (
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
