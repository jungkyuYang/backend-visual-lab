import { Hono } from 'hono';

import { evaluateBlueprint, isValidDomainId, listBlueprints } from './evaluator.js';

export function createBlueprintsRouter(): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    return c.json({
      ok: true,
      domains: listBlueprints(),
    });
  });

  router.post('/evaluate', async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return c.json(
        { ok: false, code: 'INVALID_JSON', message: '유효한 JSON 요청 본문이 필요합니다.' },
        400,
      );
    }

    const { domainId, enabledRequirements } = body as {
      domainId?: unknown;
      enabledRequirements?: unknown;
    };

    if (!isValidDomainId(domainId)) {
      return c.json(
        {
          ok: false,
          code: 'UNKNOWN_DOMAIN',
          message:
            '지원하는 도메인은 ecommerce, payment, minigame, toss-scale, chat-sns, booking 6가지입니다.',
        },
        400,
      );
    }

    if (
      enabledRequirements !== undefined &&
      (!Array.isArray(enabledRequirements) ||
        !enabledRequirements.every((item) => typeof item === 'string'))
    ) {
      return c.json(
        {
          ok: false,
          code: 'INVALID_REQUIREMENTS',
          message: 'enabledRequirements는 문자열 배열이어야 합니다.',
        },
        400,
      );
    }

    const evaluation = evaluateBlueprint(domainId, enabledRequirements);
    return c.json({
      ok: true,
      evaluation,
    });
  });

  return router;
}
