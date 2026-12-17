import { useState } from 'react';
import { Layers, Lock } from 'lucide-react';

import { STAGE_ROADMAP } from './stages/stage0/stage0-content';
import { Stage0View } from './stages/stage0/Stage0View';

export function App() {
  const [selectedStage, setSelectedStage] = useState<number>(0);
  const currentMeta = STAGE_ROADMAP.find((s) => s.id === selectedStage) ?? STAGE_ROADMAP[0];

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand-box">
          <span className="brand-badge">
            <Layers size={12} /> Zero to Senior
          </span>
          <h1 className="brand-title">Backend Visual Lab</h1>
          <p className="brand-desc">
            초등학생도 이해하는 비유로 시작해 실제 서버·DB에서 장애를 터뜨리고 고치며 배우는 백엔드
            실습실
          </p>
        </div>

        <nav className="stage-list" aria-label="커리큘럼 단계">
          {STAGE_ROADMAP.map((stage) => (
            <button
              key={stage.id}
              type="button"
              className={`stage-btn ${selectedStage === stage.id ? 'active' : ''} ${
                stage.status === 'planned' ? 'locked' : ''
              }`}
              onClick={() => setSelectedStage(stage.id)}
            >
              <div className="stage-btn-top">
                <span className="stage-num">STAGE {stage.id}</span>
                <span className={`pill ${stage.status === 'live' ? 'live' : 'soon'}`}>
                  {stage.status === 'live' ? 'LIVE' : 'NEXT'}
                </span>
              </div>
              <span className="stage-btn-title">{stage.title}</span>
              <span className="stage-btn-sub">{stage.metaphor}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="main">
        {selectedStage === 0 ? (
          <Stage0View />
        ) : (
          <div className="section-card">
            <div className="hero-kicker">
              <Lock size={14} /> STAGE {currentMeta?.id} · 다음 학습 단계
            </div>
            <h2 className="section-title" style={{ marginBottom: '8px' }}>
              {currentMeta?.title}
            </h2>
            <p className="section-subtitle" style={{ marginBottom: '16px' }}>
              비유: <strong>{currentMeta?.metaphor}</strong> · 핵심 주제: {currentMeta?.concepts}
            </p>
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--ink-sub)' }}>
              Stage 0의 HTTP·서버·DB 흐름을 완전히 소화한 뒤, 다음 단계에서 실제 코드와 라이브
              실험을 하나씩 직접 추가해 나갑니다.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
