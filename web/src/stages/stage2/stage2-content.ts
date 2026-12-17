import type { AnatomyItem } from '../../components/StageAnatomy';

export const STAGE2_CODE_LINES: string[] = [
  "// 1. 서명(HMAC-SHA256) 검증 — Payload를 1글자만 고쳐도 즉시 들통남",
  "const expectedSig = createHmac('sha256', JWT_SECRET)",
  "  .update(`${encodedHeader}.${encodedPayload}`).digest('base64url');",
  "if (!timingSafeEqual(Buffer.from(providedSig), Buffer.from(expectedSig))) {",
  "  return c.json({ ok: false, code: 'INVALID_SIGNATURE' }, 401);",
  "}",
  "",
  "// 2. Refresh Token Rotation — 1회 사용 즉시 폐기(revoked = 1)",
  "const updated = db.prepare(",
  "  'UPDATE stage2_refresh_tokens SET revoked = 1 WHERE token = ? AND revoked = 0'",
  ").run(refreshToken);",
  "if (updated.changes === 0) {",
  "  return c.json({ ok: false, code: 'TOKEN_REUSE_DETECTED' }, 401);",
  "}",
  "",
  "// 3. 프론트엔드 시니어 해법: Single-Flight Promise Queue",
  "let inFlightRefresh: Promise<RefreshResult> | null = null;",
  "function refreshOnce(refreshToken: string) {",
  "  if (!inFlightRefresh) {",
  "    inFlightRefresh = callRefreshApi(refreshToken).finally(() => {",
  "      inFlightRefresh = null;",
  "    });",
  "  }",
  "  return inFlightRefresh; // 동시 5개 요청이 단 1번의 네트워크 응답을 공유!",
  "}",
];

export const STAGE2_ANATOMY: AnatomyItem[] = [
  {
    id: 'jwt-sign',
    tag: '위조 방지 도장 (HMAC-SHA256)',
    title: '누구나 내용(Payload)을 읽을 수 있지만, 비밀키 없이는 도장을 못 찍는다',
    explanation:
      'JWT의 가운데(Payload)는 암호화가 아니라 단순 Base64 인코딩입니다. 해커가 사용자 이름을 admin으로 바꿔 보내도 서버 비밀키로 다시 계산한 서명과 달라져 401 INVALID_SIGNATURE로 즉시 차단됩니다.',
    highlightLines: [1, 2, 3, 4, 5, 6],
  },
  {
    id: 'rt-rotation',
    tag: '1회용 재발급 티켓 (Refresh Token Rotation)',
    title: 'Refresh Token은 한 번 쓰면 즉시 폐기되고 새 티켓으로 교체된다',
    explanation:
      '보안을 위해 서버는 DB에서 revoked = 0인 토큰을 원자적으로 revoked = 1로 바꿉니다. 같은 토큰으로 두 번째 요청이 오면 "탈취 또는 중복 사용(TOKEN_REUSE_DETECTED)"으로 401을 뱉습니다.',
    highlightLines: [8, 9, 10, 11, 12, 13, 14],
  },
  {
    id: 'single-flight',
    tag: '동시 갱신 합치기 (Single-Flight Queue)',
    title: 'API 5개가 동시에 만료를 만나도 갱신 요청은 단 1번만 보낸다',
    explanation:
      '대시보드 페이지처럼 API 5개가 동시에 401을 맞으면 각자 /refresh를 쏘다 4개가 전멸합니다. 진행 중인 Promise 하나를 공유(inFlightRefresh)하면 1번만 갱신하고 5개 모두 새 토큰으로 성공합니다.',
    highlightLines: [16, 17, 18, 19, 20, 21, 22, 23, 24, 25],
  },
];

export const STAGE2_CHECKPOINTS = [
  {
    title: 'JWT는 암호화되어 있으니 비밀번호나 주민번호를 넣어도 안전한가요?',
    body: '절대 아닙니다! JWT Payload는 단순 Base64Url 인코딩이라 누구나 브라우저에서 1초 만에 디코딩할 수 있습니다. 서명(Signature)은 "위조 방지"이지 "비밀 숨기기"가 아닙니다.',
  },
  {
    title: '왜 Access Token 수명을 짧게(몇 분) 두고 Refresh Token을 따로 두나요?',
    body: 'JWT는 서버 DB를 안 보고 통과시키는 구조라 탈취되어도 만료 전까지 강제 로그아웃이 어렵습니다. 그래서 Access Token 수명은 짧게 두고, 길게 유지되는 Refresh Token만 DB에 저장해 필요 시 폐기(revoke)합니다.',
  },
  {
    title: '실무에서 Refresh Token은 어디에 저장하는 것이 가장 안전한가요?',
    body: 'JavaScript로 읽을 수 있는 localStorage는 XSS 공격에 그대로 털립니다. 실무에서는 Refresh Token을 HttpOnly + Secure + SameSite 쿠키에 담아 브라우저가 자동으로만 전송하게 설계합니다.',
  },
];

export function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function encodeBase64UrlUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeBase64UrlJson(segment: string): Record<string, unknown> {
  try {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const binary = atob(base64 + pad);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return asRecord(JSON.parse(json));
  } catch {
    return {};
  }
}

export function tamperJwtPayload(token: string): string {
  const parts = token.split('.');
  const header = parts[0];
  const payload = parts[1];
  const signature = parts[2];
  if (!header || !payload || !signature) {
    return `${token}tampered`;
  }
  const decoded = decodeBase64UrlJson(payload);
  const forged = { ...decoded, sub: 'admin_해커(위조됨)', role: 'SUPER_ADMIN' };
  const forgedPayload = encodeBase64UrlUtf8(JSON.stringify(forged));
  return `${header}.${forgedPayload}.${signature}`;
}
