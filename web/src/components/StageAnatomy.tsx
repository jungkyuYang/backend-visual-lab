import { useState } from 'react';

export interface AnatomyItem {
  id: string;
  tag: string;
  title: string;
  explanation: string;
  highlightLines: ReadonlyArray<number>;
}

export interface StageAnatomyProps {
  items: ReadonlyArray<AnatomyItem>;
  codeLines: ReadonlyArray<string>;
  ariaLabel?: string;
}

export function StageAnatomy({
  items,
  codeLines,
  ariaLabel = '실제 백엔드 코드 해부',
}: StageAnatomyProps) {
  const [selectedId, setSelectedId] = useState<string>(items[0]?.id ?? '');
  const active = items.find((item) => item.id === selectedId) ?? items[0];
  const highlighted = new Set<number>(active?.highlightLines ?? []);

  return (
    <div className="anatomy-grid">
      <div className="anatomy-list">
        {items.map((item) => {
          const isActive = item.id === active?.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isActive}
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

      <div className="code-lines" aria-label={ariaLabel}>
        {codeLines.map((line, index) => {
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
