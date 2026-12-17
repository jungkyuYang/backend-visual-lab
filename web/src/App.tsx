import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Compass, Layers, Map, RotateCcw } from 'lucide-react';

import { BlueprintStudioView } from './stages/blueprints/BlueprintStudioView';
import { ArchitectureMapView } from './stages/overview/ArchitectureMapView';
import { STAGE_ROADMAP } from './stages/stage0/stage0-content';
import { Stage0View } from './stages/stage0/Stage0View';
import { Stage1View } from './stages/stage1/Stage1View';
import { Stage2View } from './stages/stage2/Stage2View';
import { Stage3View } from './stages/stage3/Stage3View';
import { Stage4View } from './stages/stage4/Stage4View';
import { Stage5View } from './stages/stage5/Stage5View';
import { Stage6View } from './stages/stage6/Stage6View';
import { Stage7View } from './stages/stage7/Stage7View';

type ActiveTab = 'overview' | 'blueprints' | number;

const PROGRESS_STORAGE_KEY = 'backend-visual-lab:visited-tabs:v1';

function tabKey(tab: ActiveTab): string {
  return String(tab);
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
  const [activeTab, setActiveTab] = useState<ActiveTab>('blueprints');
  const [visitedKeys, setVisitedKeys] = useState<string[]>(loadVisitedTabs);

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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetProgress = () => {
    setVisitedKeys([tabKey(activeTab)]);
  };

  const isVisited = (tab: ActiveTab) => visitedKeys.includes(tabKey(tab));
  const totalViews = 10;
  const completedCount = Math.min(totalViews, visitedKeys.length);
  const progressPct = Math.round((completedCount / totalViews) * 100);

  const renderContent = () => {
    if (activeTab === 'overview') {
      return <ArchitectureMapView onSelectStage={(id) => selectTab(id)} />;
    }
    if (activeTab === 'blueprints') {
      return <BlueprintStudioView onSelectStage={(id) => selectTab(id)} />;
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
      <aside className="sidebar">
        <div className="brand-box">
          <span className="brand-badge">
            <Layers size={12} /> Zero to Senior · 10 Views Live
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
                <span className={`pill ${isVisited(stage.id) ? 'done' : 'live'}`}>
                  {isVisited(stage.id) ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                      <Check size={10} /> DONE
                    </span>
                  ) : (
                    'LAB'
                  )}
                </span>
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
                <span className={`pill ${isVisited(stage.id) ? 'done' : 'live'}`}>
                  {isVisited(stage.id) ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                      <Check size={10} /> DONE
                    </span>
                  ) : (
                    'LAB'
                  )}
                </span>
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
                <span className={`pill ${isVisited(stage.id) ? 'done' : 'live'}`}>
                  {isVisited(stage.id) ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                      <Check size={10} /> DONE
                    </span>
                  ) : (
                    'LAB'
                  )}
                </span>
              </div>
              <span className="stage-btn-title">{stage.title}</span>
              <span className="stage-btn-sub">{stage.metaphor}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="main">
        {renderContent()}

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
              className="btn primary"
              onClick={() => selectTab('overview')}
            >
              다음 파트 — 2. 전체 흐름 지도(요청 1건의 10단계 여정) <ArrowRight size={14} />
            </button>
          ) : activeTab === 'overview' && nextStage ? (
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
