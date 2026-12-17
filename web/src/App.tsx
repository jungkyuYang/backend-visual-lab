import { lazy, Suspense, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Layers,
  Map,
  RotateCcw,
} from 'lucide-react';

import { BlueprintStudioView } from './stages/blueprints/BlueprintStudioView';
import { STAGE_ROADMAP } from './stages/stage0/stage0-content';

const BackendFieldGuideView = lazy(() =>
  import('./stages/field-guide/BackendFieldGuideView').then((m) => ({
    default: m.BackendFieldGuideView,
  })),
);
const ArchitectureMapView = lazy(() =>
  import('./stages/overview/ArchitectureMapView').then((m) => ({
    default: m.ArchitectureMapView,
  })),
);
const Stage0View = lazy(() =>
  import('./stages/stage0/Stage0View').then((m) => ({ default: m.Stage0View })),
);
const Stage1View = lazy(() =>
  import('./stages/stage1/Stage1View').then((m) => ({ default: m.Stage1View })),
);
const Stage2View = lazy(() =>
  import('./stages/stage2/Stage2View').then((m) => ({ default: m.Stage2View })),
);
const Stage3View = lazy(() =>
  import('./stages/stage3/Stage3View').then((m) => ({ default: m.Stage3View })),
);
const Stage4View = lazy(() =>
  import('./stages/stage4/Stage4View').then((m) => ({ default: m.Stage4View })),
);
const Stage5View = lazy(() =>
  import('./stages/stage5/Stage5View').then((m) => ({ default: m.Stage5View })),
);
const Stage6View = lazy(() =>
  import('./stages/stage6/Stage6View').then((m) => ({ default: m.Stage6View })),
);
const Stage7View = lazy(() =>
  import('./stages/stage7/Stage7View').then((m) => ({ default: m.Stage7View })),
);

type ActiveTab = 'overview' | 'blueprints' | 'field-guide' | number;

const PROGRESS_STORAGE_KEY = 'backend-visual-lab:visited-tabs:v1';

function tabKey(tab: ActiveTab): string {
  return String(tab);
}

function tabToHash(tab: ActiveTab): string {
  return typeof tab === 'number' ? `#stage-${tab}` : `#${tab}`;
}

function parseTabFromHash(hash: string): ActiveTab | null {
  const cleaned = hash.replace(/^#/, '').trim();
  if (cleaned === 'blueprints' || cleaned === 'overview' || cleaned === 'field-guide') {
    return cleaned;
  }
  const stageMatch = /^stage-([0-7])$/.exec(cleaned);
  if (stageMatch) {
    return Number(stageMatch[1]);
  }
  return null;
}

function loadInitialTab(): ActiveTab {
  if (typeof window === 'undefined') return 'blueprints';
  return parseTabFromHash(window.location.hash) ?? 'blueprints';
}

function loadVisitedTabs(): string[] {
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return ['blueprints'];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')) {
      return parsed.length > 0 ? parsed : ['blueprints'];
    }
  } catch {
    // Ignore storage errors
  }
  return ['blueprints'];
}

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(loadInitialTab);
  const [visitedKeys, setVisitedKeys] = useState<string[]>(() => {
    const initial = loadVisitedTabs();
    const initialKey = tabKey(loadInitialTab());
    return initial.includes(initialKey) ? initial : [...initial, initialKey];
  });

  useEffect(() => {
    const handleHashChange = () => {
      const next = parseTabFromHash(window.location.hash);
      if (next !== null) {
        setActiveTab(next);
        const key = tabKey(next);
        setVisitedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(visitedKeys));
    } catch {
      // Ignore storage errors
    }
  }, [visitedKeys]);

  const selectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    const key = tabKey(tab);
    setVisitedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    const nextHash = tabToHash(tab);
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetProgress = () => {
    setVisitedKeys([tabKey(activeTab)]);
  };

  const isVisited = (tab: ActiveTab) => visitedKeys.includes(tabKey(tab));
  const totalViews = 11;
  const completedCount = Math.min(totalViews, visitedKeys.length);
  const progressPct = Math.round((completedCount / totalViews) * 100);

  const renderContent = () => {
    if (activeTab === 'overview') {
      return <ArchitectureMapView onSelectStage={(id) => selectTab(id)} />;
    }
    if (activeTab === 'blueprints') {
      return <BlueprintStudioView onSelectStage={(id) => selectTab(id)} />;
    }
    if (activeTab === 'field-guide') {
      return <BackendFieldGuideView onSelectStage={(id) => selectTab(id)} />;
    }
    switch (activeTab) {
      case 0:
        return <Stage0View />;
      case 1:
        return <Stage1View />;
      case 2:
        return <Stage2View />;
      case 3:
        return <Stage3View />;
      case 4:
        return <Stage4View />;
      case 5:
        return <Stage5View />;
      case 6:
        return <Stage6View />;
      case 7:
        return <Stage7View />;
      default:
        return <Stage0View />;
    }
  };

  const prevStage =
    typeof activeTab === 'number' ? STAGE_ROADMAP.find((s) => s.id === activeTab - 1) : undefined;
  const nextStage =
    typeof activeTab === 'number'
      ? STAGE_ROADMAP.find((s) => s.id === activeTab + 1)
      : STAGE_ROADMAP[0];

  return (
    <div className="layout">
      <a href="#main-content" className="skip-link">
        본문 바로가기
      </a>
      <aside className="sidebar">
        <div className="brand-box">
          <span className="brand-badge">
            <Layers size={12} /> Zero to Senior · 11 Views Live
          </span>
          <h1 className="brand-title">Backend Visual Lab</h1>
          <p className="brand-desc">
            6대 실전 서비스 설계(쇼핑몰·결제·게임·토스·채팅·티켓팅)부터 10단계 흐름 지도와 실제
            서버·DB 장애 실습까지 한 번에 배우는 백엔드 실습실
          </p>
          <div className="progress-box" aria-label="전체 학습 진도">
            <div className="progress-top">
              <span>
                학습 진도 <strong>{completedCount}/{totalViews}</strong> ({progressPct}%)
              </span>
              {completedCount > 1 && (
                <button
                  type="button"
                  className="progress-reset-btn"
                  title="진도 초기화"
                  onClick={resetProgress}
                >
                  <RotateCcw size={11} /> 초기화
                </button>
              )}
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>

        <nav className="stage-list" aria-label="커리큘럼 단계">
          <div className="nav-group-label">STEP A · 여기서 시작! (큰 그림 &amp; 설계)</div>

          <button
            type="button"
            className={`stage-btn ${activeTab === 'blueprints' ? 'active' : ''}`}
            aria-current={activeTab === 'blueprints' ? 'page' : undefined}
            onClick={() => selectTab('blueprints')}
          >
            <div className="stage-btn-top">
              <span className="stage-num" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Map size={12} /> 1. 실전 설계 가이드
              </span>
              <span className="pill live">START</span>
            </div>
            <span className="stage-btn-title">서비스 설계 6단계 따라하기</span>
            <span className="stage-btn-sub">쇼핑몰·결제·게임·토스·채팅·티켓팅</span>
          </button>

          <button
            type="button"
            className={`stage-btn ${activeTab === 'overview' ? 'active' : ''}`}
            aria-current={activeTab === 'overview' ? 'page' : undefined}
            onClick={() => selectTab('overview')}
          >
            <div className="stage-btn-top">
              <span className="stage-num" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Compass size={12} /> 2. 전체 흐름 지도
              </span>
              <span className="pill live">MAP</span>
            </div>
            <span className="stage-btn-title">요청 1건의 10단계 여정</span>
            <span className="stage-btn-sub">버튼 클릭 → DB 저장까지 흐름</span>
          </button>

          <button
            type="button"
            className={`stage-btn ${activeTab === 'field-guide' ? 'active' : ''}`}
            aria-current={activeTab === 'field-guide' ? 'page' : undefined}
            onClick={() => selectTab('field-guide')}
          >
            <div className="stage-btn-top">
              <span className="stage-num" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <BookOpen size={12} /> 3. 필수 개념·패턴 도감
              </span>
              <span className={`pill ${isVisited('field-guide') ? 'done' : 'live'}`}>
                {isVisited('field-guide') ? 'DONE' : 'GUIDE'}
              </span>
            </div>
            <span className="stage-btn-title">MVC · GoF · N+1 · gRPC · OAuth</span>
            <span className="stage-btn-sub">모르면 헷갈리는 핵심 개념 총정리</span>
          </button>

          <div className="nav-group-label">STEP B · 기초 원리 실습 (Stage 0~2)</div>
          {STAGE_ROADMAP.filter((s) => s.id <= 2).map((stage) => (
            <button
              key={stage.id}
              type="button"
              className={`stage-btn ${activeTab === stage.id ? 'active' : ''}`}
              aria-current={activeTab === stage.id ? 'page' : undefined}
              onClick={() => selectTab(stage.id)}
            >
              <div className="stage-btn-top">
                <span className="stage-num">STAGE {stage.id}</span>
                {isVisited(stage.id) && (
                  <span className="pill done">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                      <Check size={10} /> DONE
                    </span>
                  </span>
                )}
              </div>
              <span className="stage-btn-title">{stage.title}</span>
              <span className="stage-btn-sub">{stage.metaphor}</span>
            </button>
          ))}

          <div className="nav-group-label">STEP C · 데이터·동시성 방어 (Stage 3~5)</div>
          {STAGE_ROADMAP.filter((s) => s.id >= 3 && s.id <= 5).map((stage) => (
            <button
              key={stage.id}
              type="button"
              className={`stage-btn ${activeTab === stage.id ? 'active' : ''}`}
              aria-current={activeTab === stage.id ? 'page' : undefined}
              onClick={() => selectTab(stage.id)}
            >
              <div className="stage-btn-top">
                <span className="stage-num">STAGE {stage.id}</span>
                {isVisited(stage.id) && (
                  <span className="pill done">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                      <Check size={10} /> DONE
                    </span>
                  </span>
                )}
              </div>
              <span className="stage-btn-title">{stage.title}</span>
              <span className="stage-btn-sub">{stage.metaphor}</span>
            </button>
          ))}

          <div className="nav-group-label">STEP D · 확장 &amp; 클린 설계 (Stage 6~7)</div>
          {STAGE_ROADMAP.filter((s) => s.id >= 6).map((stage) => (
            <button
              key={stage.id}
              type="button"
              className={`stage-btn ${activeTab === stage.id ? 'active' : ''}`}
              aria-current={activeTab === stage.id ? 'page' : undefined}
              onClick={() => selectTab(stage.id)}
            >
              <div className="stage-btn-top">
                <span className="stage-num">STAGE {stage.id}</span>
                {isVisited(stage.id) && (
                  <span className="pill done">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                      <Check size={10} /> DONE
                    </span>
                  </span>
                )}
              </div>
              <span className="stage-btn-title">{stage.title}</span>
              <span className="stage-btn-sub">{stage.metaphor}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main id="main-content" className="main" tabIndex={-1}>
        <Suspense
          fallback={
            <section className="section-card">
              <p className="section-desc">실습 화면을 불러오는 중입니다...</p>
            </section>
          }
        >
          {renderContent()}
        </Suspense>

        <footer
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            marginTop: '12px',
            paddingTop: '20px',
            borderTop: '1px solid var(--border)',
          }}
        >
          {typeof activeTab === 'number' && prevStage ? (
            <button type="button" className="btn" onClick={() => selectTab(prevStage.id)}>
              <ArrowLeft size={14} /> Stage {prevStage.id}: {prevStage.title}
            </button>
          ) : typeof activeTab === 'number' && activeTab === 0 ? (
            <button type="button" className="btn" onClick={() => selectTab('field-guide')}>
              <ArrowLeft size={14} /> 3. 필수 개념·패턴 도감
            </button>
          ) : activeTab === 'field-guide' ? (
            <button type="button" className="btn" onClick={() => selectTab('overview')}>
              <ArrowLeft size={14} /> 2. 전체 흐름 지도
            </button>
          ) : activeTab === 'overview' ? (
            <button type="button" className="btn" onClick={() => selectTab('blueprints')}>
              <ArrowLeft size={14} /> 1. 실전 설계 가이드
            </button>
          ) : (
            <span />
          )}

          {activeTab === 'blueprints' ? (
            <button
              type="button"
              className="btn"
              onClick={() => selectTab('overview')}
            >
              다음 파트: 2. 전체 흐름 지도(요청 1건의 10단계 여정) <ArrowRight size={14} />
            </button>
          ) : activeTab === 'overview' ? (
            <button
              type="button"
              className="btn primary"
              onClick={() => selectTab('field-guide')}
            >
              다음 파트 — 3. 필수 개념·패턴 도감(MVC·N+1·gRPC·OAuth) <ArrowRight size={14} />
            </button>
          ) : activeTab === 'field-guide' && nextStage ? (
            <button
              type="button"
              className="btn primary"
              onClick={() => selectTab(nextStage.id)}
            >
              기초 실습 시작 — Stage 0: {nextStage.title} <ArrowRight size={14} />
            </button>
          ) : nextStage ? (
            <button
              type="button"
              className="btn primary"
              onClick={() => selectTab(nextStage.id)}
            >
              다음 단계 — Stage {nextStage.id}: {nextStage.title} <ArrowRight size={14} />
            </button>
          ) : (
            <button type="button" className="btn primary" onClick={() => selectTab('blueprints')}>
              <Map size={14} /> 1. 실전 설계 가이드로 복습하기
            </button>
          )}
        </footer>
      </main>
    </div>
  );
}
