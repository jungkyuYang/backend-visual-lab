import type { ReactNode } from 'react';
import { Check, Copy, Database, Terminal } from 'lucide-react';

import { ErdModelSvg } from '../../components/visuals/ErdModelSvg';
import type { BlueprintEvaluation } from './blueprint-types';

interface BlueprintStep4DatabasePanelProps {
  evaluation: BlueprintEvaluation;
  copiedSqlId: string | null;
  onCopySql: (id: string, sql: string) => void;
  footer: ReactNode;
}

export function BlueprintStep4DatabasePanel({
  evaluation,
  copiedSqlId,
  onCopySql,
  footer,
}: BlueprintStep4DatabasePanelProps) {
  return (
    <section id="blueprint-step-4" className="section-card">
      <div className="section-head">
        <div>
          <div className="section-step">
            STEP 4 / 6 · 데이터를 담을 DB 테이블(ERD)과 핵심 SQL을 설계합니다
          </div>
          <h3 className="section-title">
            {evaluation.domain.title} — 테이블은 어떻게 나누고 SQL은 어떻게 짤까요?
          </h3>
          <p className="section-desc">
            DB 설계가 잘못되면 나중에 서버 코드를 아무리 고쳐도 버그가 계속 터집니다. ERD 관계도와
            실무 핵심 SQL 3가지를 먼저 눈으로 익히세요.
          </p>
        </div>
      </div>

      <ErdModelSvg
        tables={evaluation.engineering.erdTables}
        relations={evaluation.engineering.erdRelations}
        domainTitle={evaluation.domain.title}
      />

      <h4 className="bp-subhead" style={{ marginTop: '18px' }}>
        <Database size={15} /> 핵심 테이블 설계 이유
      </h4>
      <div className="bp-schema-grid">
        {evaluation.domain.schemas.map((schema) => (
          <div key={schema.tableName} className="bp-schema-card">
            <div className="bp-schema-name">{schema.tableName}</div>
            <div className="bp-schema-purpose">{schema.purpose}</div>
            <ul className="bp-schema-cols">
              {schema.columns.map((col) => (
                <li key={col}>
                  <code>{col}</code>
                </li>
              ))}
            </ul>
            <div className="bp-schema-note">
              <strong>💡 설계 포인트:</strong> {schema.keyDesignNote}
            </div>
          </div>
        ))}
      </div>

      <h4 className="bp-subhead" style={{ marginTop: '22px' }}>
        <Terminal size={15} /> 실무에서 바로 쓰는 핵심 DDL · 트랜잭션 · 감사 SQL
      </h4>
      <div className="bp-sql-list">
        {evaluation.engineering.sqlExamples.map((item) => (
          <div key={item.id} className="bp-sql-card">
            <div className="bp-sql-head">
              <div>
                <span className={`bp-sql-kind ${item.kind.toLowerCase()}`}>{item.kind}</span>
                <strong>{item.title}</strong>
                <p className="bp-sql-purpose">{item.purpose}</p>
              </div>
              <button
                type="button"
                className="btn sm"
                style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                onClick={() => onCopySql(item.id, item.sql)}
              >
                {copiedSqlId === item.id ? (
                  <>
                    <Check size={12} /> 복사됨
                  </>
                ) : (
                  <>
                    <Copy size={12} /> SQL 복사
                  </>
                )}
              </button>
            </div>

            <pre className="bp-sql-code">
              <code>{item.sql}</code>
            </pre>

            <div className="bp-sql-notes">
              <div className="bp-sql-note ok">
                <strong>🧒 초등학생 비유 해설:</strong> {item.kidExplanation}
              </div>
              <div className="bp-sql-note warn">
                <strong>🚨 절대 금지 안티패턴:</strong> {item.antiPatternWarning}
              </div>
            </div>
          </div>
        ))}
      </div>

      {footer}
    </section>
  );
}
