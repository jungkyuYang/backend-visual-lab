export function ProtocolCompareSvg() {
  const rows = [
    {
      name: 'REST (HTTP/JSON)',
      color: '#2563eb',
      bg: '#eff6ff',
      pattern: '요청 1번 → 응답 1번',
      bestFor: '일반 웹·앱 CRUD, 외부 공개 API (90% 기본값)',
      y: 26,
      bidirectional: false,
      streamRight: false,
    },
    {
      name: 'GraphQL',
      color: '#db2777',
      bg: '#fdf2f8',
      pattern: '단일 /graphql → 필요한 필드만 골라 응답',
      bestFor: '모바일·웹 화면마다 조합 데이터가 제각각일 때 (BFF)',
      y: 74,
      bidirectional: false,
      streamRight: false,
    },
    {
      name: 'gRPC (HTTP/2 Binary)',
      color: '#059669',
      bg: '#ecfdf5',
      pattern: 'Protobuf 바이너리 초고속 통신',
      bestFor: '내부 MSA 서버↔서버 통신 (JSON보다 5~10배 빠름)',
      y: 122,
      bidirectional: true,
      streamRight: false,
    },
    {
      name: 'SSE (Server-Sent Events)',
      color: '#d97706',
      bg: '#fffbeb',
      pattern: '연결 1번 → 서버가 단방향 스트리밍 푸시 ══▶',
      bestFor: 'ChatGPT 글자 스트리밍, 실시간 알림, 주식 시세판',
      y: 170,
      bidirectional: false,
      streamRight: true,
    },
    {
      name: 'WebSocket',
      color: '#7c3aed',
      bg: '#f5f3ff',
      pattern: '상시 양방향 파이프 ◀══════════▶',
      bestFor: '카톡 실시간 채팅, 1:1 멀티플레이 게임, 동시 편집(Figma)',
      y: 218,
      bidirectional: true,
      streamRight: true,
    },
  ];

  return (
    <div className="visual-model-frame">
      <div className="visual-model-caption">
        <span>📡 백엔드 5대 통신 프로토콜 시각 비교 (언제 무엇을 골라야 할까?)</span>
        <span style={{ color: 'var(--brand)', whiteSpace: 'nowrap' }}>
          기본은 REST · AI 스트리밍은 SSE · 실시간 양방향은 WebSocket
        </span>
      </div>

      <svg
        viewBox="0 0 848 266"
        className="visual-model-svg"
        role="img"
        aria-label="REST, GraphQL, gRPC, SSE, WebSocket 5대 통신 프로토콜 비교 다이어그램"
      >
        {rows.map((r) => (
          <g key={r.name} transform={`translate(14, ${r.y})`}>
            <rect x="0" y="0" width="820" height="38" rx="9" fill={r.bg} stroke={r.color} strokeOpacity="0.35" />

            {/* Protocol Badge */}
            <rect x="8" y="6" width="164" height="26" rx="7" fill={r.color} />
            <text x="90" y="23" textAnchor="middle" fontSize="10" fontWeight="800" fill="#ffffff">
              {r.name}
            </text>

            {/* Visual Flow Arrow */}
            <text x="188" y="23" fontSize="10" fontWeight="800" fill={r.color}>
              {r.pattern}
            </text>

            {/* Best For */}
            <text x="808" y="23" textAnchor="end" fontSize="9.8" fontWeight="700" fill="#334155">
              {r.bestFor}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
