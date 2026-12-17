import { useState } from 'react';
import { ArrowLeft, ArrowRight, Layers } from 'lucide-react';

import { STAGE_ROADMAP } from './stages/stage0/stage0-content';
import { Stage0View } from './stages/stage0/Stage0View';
import { Stage1View } from './stages/stage1/Stage1View';
import { Stage2View } from './stages/stage2/Stage2View';
import { Stage3View } from './stages/stage3/Stage3View';
import { Stage4View } from './stages/stage4/Stage4View';
import { Stage5View } from './stages/stage5/Stage5View';
import { Stage6View } from './stages/stage6/Stage6View';

function renderStage(stageId: number) {
  switch (stageId) {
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
    default:
      return <Stage0View />;
  }
}

export function App() {
  const [selectedStage, setSelectedStage] = useState<number>(0);

  const selectStage = (id: number) => {
    setSelectedStage(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const prevStage = STAGE_ROADMAP.find((s) => s.id === selectedStage - 1);
  const nextStage = STAGE_ROADMAP.find((s) => s.id === selectedStage + 1);

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand-box">
          <span className="brand-badge">
            <Layers size={12} /> Zero to Senior · 7 Stages Live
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
              className={`stage-btn ${selectedStage === stage.id ? 'active' : ''}`}
              onClick={() => selectStage(stage.id)}
            >
              <div className="stage-btn-top">
                <span className="stage-num">STAGE {stage.id}</span>
                <span className="pill live">LIVE</span>
              </div>
              <span className="stage-btn-title">{stage.title}</span>
              <span className="stage-btn-sub">{stage.metaphor}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="main">
        {renderStage(selectedStage)}

        <footer
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            marginTop: '12px',
            paddingTop: '20px',
            borderTop: '1px solid var(--border)',
          }}
        >
          {prevStage ? (
            <button type="button" className="btn" onClick={() => selectStage(prevStage.id)}>
              <ArrowLeft size={14} /> Stage {prevStage.id}: {prevStage.title}
            </button>
          ) : (
            <span />
          )}
          {nextStage ? (
            <button
              type="button"
              className="btn primary"
              onClick={() => selectStage(nextStage.id)}
            >
              다음 단계 — Stage {nextStage.id}: {nextStage.title} <ArrowRight size={14} />
            </button>
          ) : (
            <span
              style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ok)' }}
            >
              🎉 Stage 0~6 전체 완주 완료!
            </span>
          )}
        </footer>
      </main>
    </div>
  );
}
