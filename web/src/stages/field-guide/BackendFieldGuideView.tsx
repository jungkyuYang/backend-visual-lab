import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Code2,
  Database,
  KeyRound,
  Layers,
  Network,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

import { MvcEvolutionSvg } from '../../components/visuals/MvcEvolutionSvg';
import { ProtocolCompareSvg } from '../../components/visuals/ProtocolCompareSvg';
import {
  AUTH_COMPARISON,
  FIELD_GUIDE_TOPICS,
  GOF_CORE_6,
  ORM_COMPARISON,
  type FieldGuideTopicId,
} from './field-guide-data';

interface BackendFieldGuideViewProps {
  onSelectStage: (stageId: number) => void;
}

export function BackendFieldGuideView({ onSelectStage }: BackendFieldGuideViewProps) {
  const [activeTopic, setActiveTopic] = useState<FieldGuideTopicId>('mvc-arch');

  const currentMeta =
    FIELD_GUIDE_TOPICS.find((t) => t.id === activeTopic) ?? FIELD_GUIDE_TOPICS[0]!;

  return (
    <div>
      <header className="stage-hero" style={{ marginBottom: '16px' }}>
        <span className="stage-eyebrow">
          <BookOpen size={13} /> BACKEND FIELD GUIDE · 프론트엔드가 꼭 알아야 할 백엔드 핵심 개념·패턴 도감
        </span>
        <h2>MVC · GoF 패턴 · ORM/N+1 · gRPC/SSE · OAuth · DDD 한 번에 정리하기</h2>
        <p>
          실무 대화나 면접에서 꼭 나오지만 처음엔 헷갈리는 <strong>6가지 백엔드 필수 개념</strong>을
          초등학생 비유, 시각 모델, 그리고 <strong>&ldquo;언제 쓰고 언제 쓰지 마라&rdquo;</strong>{' '}
          기준표로 정리했습니다.
        </p>
      </header>

      {/* Topic Selector Pills */}
      <div className="bp-stepper-shell" style={{ marginBottom: '20px' }}>
        <div className="bp-stepper-list" role="tablist" aria-label="백엔드 필수 개념 도감 목차">
          {FIELD_GUIDE_TOPICS.map((topic) => {
            const active = topic.id === activeTopic;
            return (
              <button
                key={topic.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`bp-stepper-btn ${active ? 'current' : ''}`}
                onClick={() => setActiveTopic(topic.id)}
              >
                <span className="bp-stepper-num">{topic.number}</span>
                <span className="bp-stepper-text">
                  <span className="bp-stepper-title">{topic.shortTitle}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="bp-now-banner">
          <span className="bp-now-badge">TOPIC {currentMeta.number}</span>
          <strong>{currentMeta.headline}</strong>
          <span className="bp-now-hint">💬 {currentMeta.kidQuestion}</span>
        </div>
      </div>

      {/* TOPIC 1: MVC vs 3-Layer vs Hexagonal */}
      {activeTopic === 'mvc-arch' && (
        <section className="section-card">
          <div className="section-head">
            <div>
              <div className="section-step">TOPIC 01 · MVC 패턴의 진짜 정체와 현대 백엔드 진화</div>
              <h3 className="section-title">
                &ldquo;MVC를 배웠는데 왜 요즘 회사는 Controller → Service → Repository라고 부르나요?&rdquo;
              </h3>
            </div>
            <button
              type="button"
              className="btn primary"
              onClick={() => onSelectStage(7)}
            >
              Stage 7 4계층·DI 직접 실습 <ArrowRight size={14} />
            </button>
          </div>

          <MvcEvolutionSvg />

          <div className="bp-scale-compare-grid" style={{ marginTop: '16px' }}>
            <div className="bp-info-card blue">
              <strong>1. 옛날 MVC (Model · View · Controller)</strong>
              <p>
                과거에는 백엔드 서버가 HTML 화면(View: JSP, EJS, Thymeleaf)까지 직접 그려서
                브라우저에 내려줬습니다. 그래서 <strong>요청 받는 Controller</strong>,{' '}
                <strong>데이터/규칙 Model</strong>, <strong>화면 View</strong> 3조각이 MVC였습니다.
              </p>
            </div>
            <div className="bp-info-card green">
              <strong>2. 현대 REST API의 3-Layer (Controller · Service · Repository)</strong>
              <p>
                React/Next.js/모바일 앱이 화면(View)을 전담하면서 백엔드는 JSON만 내려줍니다.
                대신 비대해진 Model을 <strong>비즈니스 규칙(Service)</strong>과{' '}
                <strong>DB 저장(Repository)</strong>으로 쪼갠 것이 현대 백엔드의 표준 3-Layer(미들웨어 포함 4-Layer)입니다!
              </p>
            </div>
          </div>

          <div className="bp-metaphor-box" style={{ marginTop: '14px' }}>
            <p className="bp-metaphor-quote">🎯 한 줄 결론 (면접·실무에서 이렇게 답하세요!)</p>
            <p className="bp-metaphor-text" style={{ marginBottom: 0 }}>
              &ldquo;전통 MVC에서 View가 프론트엔드(React)로 독립하면서, 백엔드는 Controller(HTTP) →
              Service(비즈니스 규칙) → Repository(DB)의 3-Layer로 진화했습니다. 여기서 외부 PG사나
              DB 교체가 잦은 핵심 도메인만 인터페이스(Port)로 한 번 더 감싼 것이 Hexagonal(Clean)
              아키텍처입니다.&rdquo;
            </p>
          </div>
        </section>
      )}

      {/* TOPIC 2: GoF Core 6 Backend Patterns */}
      {activeTopic === 'gof-patterns' && (
        <section className="section-card">
          <div className="section-head">
            <div>
              <div className="section-step">TOPIC 02 · GoF 디자인 패턴 중 백엔드 실무 90% 핵심 6종</div>
              <h3 className="section-title">
                23개를 억지로 외우지 마세요 — 실제 백엔드 코드에 매일 나오는 딱 6가지만 알면 됩니다
              </h3>
            </div>
          </div>

          <div className="bp-pattern-grid">
            {GOF_CORE_6.map((pat) => (
              <div key={pat.name} className="bp-pattern-card">
                <div className="bp-decision-head">
                  <div>
                    <span className="bp-pattern-cat">{pat.group} 패턴</span>
                    <div className="bp-pattern-title">{pat.name}</div>
                  </div>
                </div>
                <div className="bp-pattern-metaphor">🧒 비유: {pat.metaphor}</div>
                <div className="bp-pattern-block ok">
                  <strong>✅ 백엔드 실무 어디에 쓰이나?</strong>
                  <p>{pat.realBackendUse}</p>
                </div>
                <div className="bp-pattern-block warn">
                  <strong>🚨 초보자 주의 / 과설계 경고</strong>
                  <p>{pat.caution}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TOPIC 3: ORM vs Query Builder vs Raw SQL & N+1 */}
      {activeTopic === 'orm-n1' && (
        <section className="section-card">
          <div className="section-head">
            <div>
              <div className="section-step">TOPIC 03 · DB 접근 기술 선정 &amp; 악명 높은 N+1 쿼리 폭탄</div>
              <h3 className="section-title">
                ORM 쓰다가 서버가 갑자기 10배 느려지는 이유 — N+1 쿼리 문제와 3가지 도구 비교
              </h3>
            </div>
            <button
              type="button"
              className="btn primary"
              onClick={() => onSelectStage(3)}
            >
              Stage 3 인덱스·쿼리 실습 <ArrowRight size={14} />
            </button>
          </div>

          <div className="bp-stack-grid" style={{ marginBottom: '18px' }}>
            {ORM_COMPARISON.map((item) => (
              <div key={item.tool} className="bp-stack-card">
                <div className="bp-stack-cat">DB ACCESS LAYER</div>
                <div className="bp-stack-rec">{item.tool}</div>
                <div className="bp-stack-alt">🧒 {item.metaphor}</div>
                <div className="bp-pattern-block ok">
                  <strong>장점:</strong> {item.pros}
                </div>
                <div className="bp-pattern-block warn">
                  <strong>단점:</strong> {item.cons}
                </div>
                <p className="bp-stack-why">
                  <strong>🎯 추천 상황:</strong> {item.pickWhen}
                </p>
              </div>
            ))}
          </div>

          <h4 className="bp-subhead">
            <Database size={15} /> 초보자가 ORM에서 100% 당하는 &ldquo;N+1 쿼리 폭탄&rdquo; 비교
          </h4>
          <div className="bp-sql-notes">
            <div className="bp-sql-card" style={{ borderColor: '#fca5a5', background: '#fef2f2' }}>
              <strong style={{ color: '#b91c1c' }}>❌ BAD: N+1 쿼리 (주문 100건 조회 = SQL 101번 실행!)</strong>
              <pre className="bp-sql-code">
                <code>{`-- 1번 쿼리: 최근 주문 100건 조회
SELECT * FROM orders LIMIT 100;

-- 반복문 안에서 유저를 1명씩 100번 추가 조회 (총 101번 왕복!)
SELECT * FROM users WHERE id = 1;
SELECT * FROM users WHERE id = 2;
... (100번 반복 -> 서버 응답 1.5초 폭사!)`}</code>
              </pre>
            </div>

            <div className="bp-sql-card" style={{ borderColor: '#86efac', background: '#f0fdf4' }}>
              <strong style={{ color: '#15803d' }}>✅ GOOD: JOIN / IN 절 일괄 조회 (SQL 딱 1~2번!)</strong>
              <pre className="bp-sql-code">
                <code>{`-- 방법 A: JOIN으로 단 1번의 SQL에 끝내기
SELECT o.id, o.total_krw, u.nickname
FROM orders o
JOIN users u ON u.id = o.user_id
LIMIT 100;

-- 방법 B: ORM Eager Loading (Prisma include / WHERE id IN (...))
SELECT * FROM users WHERE id IN (1, 2, 3, ..., 100);`}</code>
              </pre>
            </div>
          </div>
        </section>
      )}

      {/* TOPIC 4: REST vs GraphQL vs gRPC vs SSE vs WebSocket */}
      {activeTopic === 'protocols' && (
        <section className="section-card">
          <div className="section-head">
            <div>
              <div className="section-step">TOPIC 04 · 5대 통신 프로토콜 선정 기준</div>
              <h3 className="section-title">
                &ldquo;채팅은 WebSocket, AI 스트리밍은 SSE, 내부 MSA는 gRPC — 왜 나눠 쓸까요?&rdquo;
              </h3>
            </div>
          </div>

          <ProtocolCompareSvg />

          <div className="bp-ops-rules-grid">
            <div className="bp-info-card blue">
              <strong>
                <Network size={13} style={{ verticalAlign: 'middle' }} /> 90%의 기본 정답 = REST API
              </strong>
              <p>
                HTTP 캐싱(CDN), 상태코드(200/201/400/401/429), 디버깅이 가장 쉽습니다. 명확한
                이유가 없다면 무조건 REST로 시작하세요.
              </p>
            </div>
            <div className="bp-info-card amber">
              <strong>⚡ ChatGPT 글자 스트리밍 = SSE (WebSocket보다 훨씬 가벼움!)</strong>
              <p>
                서버에서 클라이언트로만 데이터를 흘려보내면 될 때(AI 응답, 알림, 주식 시세)는
                일반 HTTP 위에서 자동 재연결까지 지원하는 SSE가 WebSocket보다 운영이 5배 쉽습니다.
              </p>
            </div>
            <div className="bp-info-card purple">
              <strong>🎮 양방향 초저지연 = WebSocket (채팅·실시간 게임)</strong>
              <p>
                클라이언트도 초당 수십 번 데이터를 쏘고 서버도 즉시 답해야 할 때 씁니다. 단, 서버가
                2대 이상이면 Redis Pub/Sub과 Sticky 라우팅이 함께 필요합니다.
              </p>
            </div>
            <div className="bp-info-card green">
              <strong>🚀 GraphQL &amp; gRPC는 &ldquo;팀·서비스가 커진 뒤&rdquo; 꺼내는 카드</strong>
              <p>
                GraphQL은 웹/iOS/Android 화면마다 조합 데이터가 너무 다를 때(BFF), gRPC는 내부
                마이크로서비스 간 초고속 바이너리 통신이 필요할 때 도입합니다.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* TOPIC 5: Cookie-Session vs JWT vs OAuth 2.0 */}
      {activeTopic === 'auth-oauth' && (
        <section className="section-card">
          <div className="section-head">
            <div>
              <div className="section-step">TOPIC 05 · 인증(Authentication)과 인가(Authorization) 3대 방식</div>
              <h3 className="section-title">
                Session vs JWT vs OAuth 2.0 — &ldquo;무조건 JWT가 좋은 게 아닙니다!&rdquo;
              </h3>
            </div>
            <button
              type="button"
              className="btn primary"
              onClick={() => onSelectStage(2)}
            >
              Stage 2 JWT·변조·갱신 실습 <ArrowRight size={14} />
            </button>
          </div>

          <div className="bp-stack-grid">
            {AUTH_COMPARISON.map((item) => (
              <div key={item.method} className="bp-stack-card">
                <div className="bp-stack-cat">
                  <KeyRound size={11} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                  AUTH STRATEGY
                </div>
                <div className="bp-stack-rec">{item.method}</div>
                <div className="bp-stack-alt">🧒 {item.metaphor}</div>
                <div className="bp-pattern-block ok">
                  <strong>✅ 강점:</strong> {item.strength}
                </div>
                <div className="bp-pattern-block warn">
                  <strong>⚠️ 약점/주의:</strong> {item.weakness}
                </div>
                <p className="bp-stack-why">
                  <strong>🎯 최적 사례:</strong> {item.bestFor}
                </p>
              </div>
            ))}
          </div>

          <div className="bp-metaphor-box" style={{ marginTop: '16px' }}>
            <p className="bp-metaphor-quote">🔐 프론트엔드가 반드시 알아야 할 토큰 저장 보안 1원칙</p>
            <p className="bp-metaphor-text" style={{ marginBottom: 0 }}>
              Refresh Token이나 세션 ID를 <code>localStorage</code>에 넣으면 XSS(악성 스크립트) 한
              줄에 통째로 털립니다. 반드시 자바스크립트가 읽을 수 없는{' '}
              <strong><code>HttpOnly; Secure; SameSite=Lax</code> 쿠키</strong>에 보관하세요!
            </p>
          </div>
        </section>
      )}

      {/* TOPIC 6: DDD & DTO vs Entity */}
      {activeTopic === 'ddd-dto' && (
        <section className="section-card">
          <div className="section-head">
            <div>
              <div className="section-step">TOPIC 06 · DDD 핵심 3요소 &amp; DTO vs Entity 분리 원칙</div>
              <h3 className="section-title">
                &ldquo;왜 DB에서 꺼낸 User 객체를 그대로 JSON으로 내려주면 대형 보안 사고가 날까요?&rdquo;
              </h3>
            </div>
          </div>

          <div className="bp-sql-notes" style={{ marginBottom: '18px' }}>
            <div className="bp-sql-card" style={{ borderColor: '#fca5a5', background: '#fef2f2' }}>
              <strong style={{ color: '#b91c1c' }}>
                <ShieldAlert size={14} style={{ verticalAlign: 'middle', marginRight: '5px' }} />
                ❌ BAD: DB Entity를 그대로 API 응답에 반환
              </strong>
              <pre className="bp-sql-code">
                <code>{`// DB에서 SELECT * FROM users 한 객체를 그대로 전송!
return c.json(userEntity);
// -> { id: 1, email: "a@b.com",
//      password_hash: "$2b$10$...",  <-- 비밀번호 해시 유출!
//      is_admin: false,              <-- 내부 권한 구조 노출!
//      ci_di_secret: "..." }         <-- 개인정보 사고!`}</code>
              </pre>
            </div>

            <div className="bp-sql-card" style={{ borderColor: '#86efac', background: '#f0fdf4' }}>
              <strong style={{ color: '#15803d' }}>
                <Code2 size={14} style={{ verticalAlign: 'middle', marginRight: '5px' }} />
                ✅ GOOD: 명시적 DTO(Data Transfer Object)로 변환 후 반환
              </strong>
              <pre className="bp-sql-code">
                <code>{`// 외부로 나가도 안전한 필드만 명시적으로 골라 DTO 생성!
const toUserPublicDto = (u: UserEntity): UserPublicDto => ({
  id: u.id,
  nickname: u.nickname,
  createdAt: u.createdAt,
});
return c.json(toUserPublicDto(userEntity));
// -> DB 컬럼 이름이 바뀌어도 API 스펙이 안 깨집니다!`}</code>
              </pre>
            </div>
          </div>

          <h4 className="bp-subhead">
            <Layers size={15} /> DDD (도메인 주도 설계) — 무섭게 들리지만 딱 3개 개념만 알면 됩니다
          </h4>
          <div className="bp-scale-grid">
            <div className="bp-scale-card">
              <span className="bp-scale-phase">
                <Sparkles size={13} /> 1. Entity (엔티티)
              </span>
              <div className="bp-scale-arch">고유 ID로 식별되는 살아있는 객체</div>
              <p className="bp-schema-note" style={{ margin: 0 }}>
                예: <strong>회원(User), 주문(Order)</strong>. 닉네임이나 배송지가 바뀌어도 고유{' '}
                <code>id</code>가 같으면 같은 사람·같은 주문입니다.
              </p>
            </div>
            <div className="bp-scale-card">
              <span className="bp-scale-phase">
                <Sparkles size={13} /> 2. Value Object (값 객체 · VO)
              </span>
              <div className="bp-scale-arch">ID 없이 값 자체가 정체성인 불변 객체</div>
              <p className="bp-schema-note" style={{ margin: 0 }}>
                예: <strong>Money(10,000원, KRW), Email, 주소</strong>. 10,000원 지폐 두 장은
                고유번호가 달라도 같은 값이며, 음수 금액(-500원)을 생성 단계에서 차단합니다.
              </p>
            </div>
            <div className="bp-scale-card">
              <span className="bp-scale-phase">
                <Sparkles size={13} /> 3. Aggregate (애그리거트)
              </span>
              <div className="bp-scale-arch">함께 일관성을 지켜야 하는 트랜잭션 묶음</div>
              <p className="bp-schema-note" style={{ margin: 0 }}>
                예: <strong>주문(Order) + 주문항목(OrderItems)</strong>. 주문항목만 멋대로 수정하면
                총액이 깨지므로, 반드시 대표 루트(<code>Order</code>)를 통해서만 수정하고 한
                트랜잭션으로 저장합니다.
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
