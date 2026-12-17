interface ScaleUpOutModelSvgProps {
  domainTitle: string;
}

export function ScaleUpOutModelSvg({ domainTitle }: ScaleUpOutModelSvgProps) {
  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>📈 Scale-Up (수직 확장) vs Scale-Out (수평 확장) 시각 모델 — {domainTitle}</span>
        <span style={{ color: 'var(--brand)', whiteSpace: 'nowrap' }}>
          DB Primary = Scale-Up 우선 · Stateless API = Scale-Out 우선
        </span>
      </div>

      <svg
        viewBox="0 0 840 218"
        className="visual-model-svg"
        role="img"
        aria-label="Scale-Up 수직 확장과 Scale-Out 수평 확장 비교 모델"
      >
        <defs>
          <marker id="sc-arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
          </marker>
          <marker id="sc-arrow-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
          </marker>
        </defs>

        {/* Left Panel: Scale-Up */}
        <rect x="12" y="14" width="398" height="190" rx="14" fill="#eff6ff" stroke="#bfdbfe" strokeWidth="1.5" />
        <text x="28" y="38" fontSize="11.5" fontWeight="800" fill="#1d4ed8">
          ⬆️ Scale-Up (수직 확장 · 더 큰 컴퓨터로 교체)
        </text>

        {/* Small server */}
        <rect x="34" y="76" width="94" height="64" rx="10" fill="#ffffff" stroke="#93c5fd" strokeWidth="1.5" />
        <text x="81" y="102" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#1e3a8a">
          서버 1대
        </text>
        <text x="81" y="120" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#64748b">
          2 Core · 4GB
        </text>

        <line x1="134" y1="108" x2="188" y2="108" stroke="#2563eb" strokeWidth="2.5" markerEnd="url(#sc-arrow-blue)" />
        <text x="160" y="98" textAnchor="middle" fontSize="8.8" fontWeight="800" fill="#2563eb">
          사양 업!
        </text>

        {/* Big server */}
        <rect x="196" y="54" width="194" height="106" rx="12" fill="#2563eb" />
        <text x="293" y="84" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#ffffff">
          고성능 대형 서버 1대
        </text>
        <text x="293" y="104" textAnchor="middle" fontSize="10" fontWeight="700" fill="#dbeafe">
          16 Core · 64GB · NVMe SSD
        </text>
        <rect x="216" y="118" width="154" height="28" rx="7" fill="#1e40af" />
        <text x="293" y="135" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#ffffff">
          코드 수정 0줄 · DB Primary 정석
        </text>

        <text x="28" y="188" fontSize="9.5" fontWeight="700" fill="#1e40af">
          장점: 제일 빠르고 단순함 | 한계: 1대 고장 시 중단 + 하드웨어 상한선
        </text>

        {/* Right Panel: Scale-Out */}
        <rect x="428" y="14" width="400" height="190" rx="14" fill="#ecfdf5" stroke="#a7f3d0" strokeWidth="1.5" />
        <text x="444" y="38" fontSize="11.5" fontWeight="800" fill="#047857">
          ➡️ Scale-Out (수평 확장 · 서버 대수 늘리기)
        </text>

        {/* Load Balancer */}
        <rect x="444" y="78" width="96" height="60" rx="10" fill="#059669" />
        <text x="492" y="104" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#ffffff">
          Load Balancer
        </text>
        <text x="492" y="121" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#d1fae5">
          트래픽 균등 분산
        </text>

        {/* Fan out arrows */}
        <line x1="542" y1="96" x2="588" y2="68" stroke="#059669" strokeWidth="2.2" className="svg-flow-pipe" markerEnd="url(#sc-arrow-green)" />
        <line x1="542" y1="108" x2="588" y2="108" stroke="#059669" strokeWidth="2.2" className="svg-flow-pipe" markerEnd="url(#sc-arrow-green)" />
        <line x1="542" y1="120" x2="588" y2="148" stroke="#059669" strokeWidth="2.2" className="svg-flow-pipe" markerEnd="url(#sc-arrow-green)" />

        {/* 3 Stateless Nodes */}
        {[
          { y: 50, name: 'API 서버 #1', sub: 'Stateless (JWT)' },
          { y: 90, name: 'API 서버 #2', sub: 'Stateless (JWT)' },
          { y: 130, name: 'API 서버 #3 (+자동증설)', sub: '1대 죽어도 무중단' },
        ].map((box) => (
          <g key={box.name} transform={`translate(596, ${box.y})`}>
            <rect x="0" y="0" width="128" height="34" rx="8" fill="#ffffff" stroke="#10b981" strokeWidth="1.5" />
            <text x="64" y="14" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#064e3b">
              {box.name}
            </text>
            <text x="64" y="27" textAnchor="middle" fontSize="8.2" fontWeight="600" fill="#047857">
              {box.sub}
            </text>
          </g>
        ))}

        {/* Shared Redis/DB on right */}
        <rect x="742" y="62" width="74" height="92" rx="10" fill="#ffffff" stroke="#059669" strokeWidth="1.5" strokeDasharray="4 3" />
        <text x="779" y="96" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#065f46">
          공용
        </text>
        <text x="779" y="112" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#065f46">
          Redis/DB
        </text>
        <text x="779" y="130" textAnchor="middle" fontSize="8" fontWeight="600" fill="#64748b">
          상태 외부화
        </text>

        <line x1="726" y1="108" x2="739" y2="108" stroke="#059669" strokeWidth="2" />

        <text x="444" y="188" fontSize="9.5" fontWeight="700" fill="#065f46">
          장점: 무중단·무한 확장 | 필수 조건: 서버 메모리 세션 금지(JWT/Redis 외부화)
        </text>
      </svg>
    </div>
  );
}
