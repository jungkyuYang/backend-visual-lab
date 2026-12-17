import { useState } from 'react';

import { STAGE0_ANATOMY, STAGE0_CODE_LINES } from './stage0-content';

export function CodeAnatomy() {
  const [selectedId, setSelectedId] = useState<string>(STAGE0_ANATOMY[0]?.id ?? 'route');
  const active = STAGE0_ANATOMY.find((item) => item.id === selectedId) ?? STAGE0_ANATOMY[0];
  const highlighted = new Set(active?.highlightLines ?? []);

  return (
    <div className="anatomy-grid">
      <div className="anatomy-list">
        {STAGE0_ANATOMY.map((item) => {
          const isActive = item.id === active?.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`anatomy-item ${isActive ? 'active' : ''}`}
              onClick={() => setSelectedId(item.id)}
            >
              <span className="anatomy-item-tag">{item.tag}</span>
              <h4>{item.title}</h4>
              <p>{item.explanation}</p>
            </button>
          );
        })}
      </div>

      <div className="code-lines" aria-label="실제 백엔드 코드 해부">
        {STAGE0_CODE_LINES.map((line, index) => {
          const lineNo = index + 1;
          const isHl = highlighted.has(lineNo);
          return (
            <div key={lineNo} className={`code-line ${isHl ? 'hl' : ''}`}>
              <span className="line-no">{lineNo}</span>
              <span>{line || ' '}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
