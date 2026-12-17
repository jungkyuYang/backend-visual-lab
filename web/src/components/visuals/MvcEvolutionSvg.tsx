export function MvcEvolutionSvg() {
  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>🏛️ MVC에서 3-Layer · Hexagonal로 왜 진화했는가? (한눈에 보는 백엔드 구조 진화)</span>
        <span style={{ color: 'var(--brand)', whiteSpace: 'nowrap' }}>
          View가 React로 분리 → Service 계층 탄생 → Port로 외부 격리
        </span>
      </div>

      <svg
        viewBox="0 0 848 228"
        className="visual-model-svg"
        role="img"
        aria-label="MVC 패턴에서 3-Layer와 Hexagonal 아키텍처로의 진화 모델"
      >
        <defs>
          <marker id="mvc-arrow-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
          </marker>
          <marker id="mvc-arrow-g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
          </marker>
          <marker id="mvc-arrow-p" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed" />
          </marker>
        </defs>

        {/* Box 1: Classic MVC */}
        <rect x="12" y="14" width="260" height="200" rx="13" fill="#eff6ff" stroke="#bfdbfe" strokeWidth="1.5" />
        <text x="26" y="36" fontSize="11" fontWeight="800" fill="#1d4ed8">
          1. 전통 MVC (서버가 HTML까지 그림)
        </text>
        <rect x="26" y="50" width="232" height="34" rx="8" fill="#2563eb" />
        <text x="142" y="71" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#ffffff">
          Controller (요청 접수 · 흐름 제어)
        </text>

        <line x1="88" y1="84" x2="88" y2="108" stroke="#2563eb" strokeWidth="2" markerEnd="url(#mvc-arrow-b)" />
        <line x1="196" y1="84" x2="196" y2="108" stroke="#2563eb" strokeWidth="2" markerEnd="url(#mvc-arrow-b)" />

        <rect x="26" y="114" width="110" height="44" rx="8" fill="#ffffff" stroke="#93c5fd" strokeWidth="1.5" />
        <text x="81" y="133" textAnchor="middle" fontSize="10" fontWeight="800" fill="#1e3a8a">
          Model
        </text>
        <text x="81" y="149" textAnchor="middle" fontSize="8.3" fontWeight="600" fill="#475569">
          규칙 + DB (비대해짐)
        </text>

        <rect x="148" y="114" width="110" height="44" rx="8" fill="#ffffff" stroke="#93c5fd" strokeWidth="1.5" />
        <text x="203" y="133" textAnchor="middle" fontSize="10" fontWeight="800" fill="#1e3a8a">
          View (HTML)
        </text>
        <text x="203" y="149" textAnchor="middle" fontSize="8.3" fontWeight="600" fill="#475569">
          JSP · EJS · Thymeleaf
        </text>

        <text x="26" y="182" fontSize="8.8" fontWeight="700" fill="#1e40af">
          특징: Spring MVC/Rails/Django 기본 틀
        </text>
        <text x="26" y="198" fontSize="8.5" fontWeight="600" fill="#475569">
          한계: SPA(React) 시대에 서버 View 분리 필요
        </text>

        {/* Box 2: 3-Layer REST API */}
        <rect x="292" y="14" width="262" height="200" rx="13" fill="#ecfdf5" stroke="#a7f3d0" strokeWidth="1.5" />
        <text x="306" y="36" fontSize="11" fontWeight="800" fill="#047857">
          2. 3-Layer REST API (현대 실무 표준!)
        </text>

        <rect x="306" y="48" width="234" height="30" rx="7" fill="#059669" />
        <text x="423" y="67" textAnchor="middle" fontSize="10" fontWeight="800" fill="#ffffff">
          Controller (HTTP 파싱 · DTO 검증 · JSON)
        </text>
        <line x1="423" y1="78" x2="423" y2="92" stroke="#059669" strokeWidth="2" markerEnd="url(#mvc-arrow-g)" />

        <rect x="306" y="96" width="234" height="30" rx="7" fill="#ffffff" stroke="#10b981" strokeWidth="1.6" />
        <text x="423" y="115" textAnchor="middle" fontSize="10" fontWeight="800" fill="#064e3b">
          Service (핵심 비즈니스 규칙 · 트랜잭션)
        </text>
        <line x1="423" y1="126" x2="423" y2="140" stroke="#059669" strokeWidth="2" markerEnd="url(#mvc-arrow-g)" />

        <rect x="306" y="144" width="234" height="30" rx="7" fill="#ffffff" stroke="#10b981" strokeWidth="1.6" />
        <text x="423" y="163" textAnchor="middle" fontSize="10" fontWeight="800" fill="#064e3b">
          Repository (SQL · ORM · DB 저장 전담)
        </text>

        <text x="306" y="198" fontSize="8.7" fontWeight="700" fill="#065f46">
          View는 React/앱으로 분리 · Model을 Service+Repo로 쪼갬!
        </text>

        {/* Box 3: Hexagonal / Clean */}
        <rect x="574" y="14" width="262" height="200" rx="13" fill="#f5f3ff" stroke="#ddd6fe" strokeWidth="1.5" />
        <text x="588" y="36" fontSize="11" fontWeight="800" fill="#6d28d9">
          3. Hexagonal · Clean (금융/대규모 확장)
        </text>

        <rect x="644" y="54" width="122" height="62" rx="12" fill="#7c3aed" />
        <text x="705" y="79" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#ffffff">
          Domain Core
        </text>
        <text x="705" y="96" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#ede9fe">
          순수 규칙 (HTTP/SQL 0%)
        </text>

        {/* Left & Right Adapters */}
        <rect x="586" y="132" width="110" height="38" rx="8" fill="#ffffff" stroke="#a78bfa" strokeWidth="1.5" />
        <text x="641" y="149" textAnchor="middle" fontSize="9.2" fontWeight="800" fill="#4c1d95">
          In Adapter
        </text>
        <text x="641" y="162" textAnchor="middle" fontSize="8" fontWeight="600" fill="#6d28d9">
          REST · gRPC · Queue
        </text>

        <rect x="714" y="132" width="110" height="38" rx="8" fill="#ffffff" stroke="#a78bfa" strokeWidth="1.5" />
        <text x="769" y="149" textAnchor="middle" fontSize="9.2" fontWeight="800" fill="#4c1d95">
          Out Adapter (Port)
        </text>
        <text x="769" y="162" textAnchor="middle" fontSize="8" fontWeight="600" fill="#6d28d9">
          Postgres · 토스PG · Mock
        </text>

        <line x1="641" y1="132" x2="676" y2="118" stroke="#7c3aed" strokeWidth="2" markerEnd="url(#mvc-arrow-p)" />
        <line x1="769" y1="132" x2="734" y2="118" stroke="#7c3aed" strokeWidth="2" markerEnd="url(#mvc-arrow-p)" />

        <text x="588" y="198" fontSize="8.7" fontWeight="700" fill="#5b21b6">
          의존성 역전(DIP): DB·PG 교체해도 Core 코드 0줄 수정!
        </text>
      </svg>
    </div>
  );
}
