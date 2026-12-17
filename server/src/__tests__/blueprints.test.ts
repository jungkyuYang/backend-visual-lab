import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../app.js';
import { createDatabase, type LabDatabase } from '../db/sqlite.js';

describe('Real-World System Design Blueprints API', () => {
  let db: LabDatabase;
  let app: ReturnType<typeof createApp>;

  beforeAll(() => {
    db = createDatabase(':memory:');
    app = createApp(db);
  });

  afterAll(() => {
    db.close();
  });

  it('GET /api/blueprints returns all 6 domain blueprints with requirement options', async () => {
    const res = await app.request('/api/blueprints');
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      domains: Array<{ id: string; requirements: Array<{ id: string }> }>;
    };
    expect(body.ok).toBe(true);
    expect(body.domains.map((d) => d.id)).toEqual([
      'ecommerce',
      'payment',
      'minigame',
      'toss-scale',
      'chat-sns',
      'booking',
    ]);
    for (const domain of body.domains) {
      expect(domain.requirements.length).toBe(4);
    }
  });

  it('POST /api/blueprints/evaluate morphs ecommerce architecture from MVP to Distributed when toggling requirements', async () => {
    const mvpRes = await app.request('/api/blueprints/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domainId: 'ecommerce', enabledRequirements: [] }),
    });
    expect(mvpRes.status).toBe(200);
    const mvpBody = (await mvpRes.json()) as {
      ok: boolean;
      evaluation: {
        complexityTier: string;
        activeNodeCount: number;
        decisions: unknown[];
        nodes: Array<{ id: string; active: boolean }>;
      };
    };
    expect(mvpBody.evaluation.complexityTier).toBe('mvp-single');
    expect(mvpBody.evaluation.activeNodeCount).toBe(3);
    expect(mvpBody.evaluation.decisions.length).toBe(0);

    const scaleRes = await app.request('/api/blueprints/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        domainId: 'ecommerce',
        enabledRequirements: ['flash_sale', 'pg_payment', 'catalog_search', 'multi_server'],
      }),
    });
    expect(scaleRes.status).toBe(200);
    const scaleBody = (await scaleRes.json()) as {
      ok: boolean;
      evaluation: {
        complexityTier: string;
        activeNodeCount: number;
        totalNodeCount: number;
        decisions: unknown[];
        nodes: Array<{ id: string; active: boolean }>;
      };
    };
    expect(scaleBody.evaluation.complexityTier).toBe('distributed-scale');
    expect(scaleBody.evaluation.activeNodeCount).toBe(scaleBody.evaluation.totalNodeCount);
    expect(scaleBody.evaluation.decisions.length).toBe(4);
    expect(scaleBody.evaluation.nodes.find((n) => n.id === 'app-lock')?.active).toBe(true);
    expect(
      (scaleBody.evaluation as { edges?: Array<{ id: string; active: boolean }> }).edges?.find(
        (e) => e.id === 'e-client-api',
      )?.active,
    ).toBe(false);
  });

  it('POST /api/blueprints/evaluate supports all 6 domains with full engineering & quiz packs and rejects invalid input', async () => {
    for (const domainId of ['ecommerce', 'payment', 'minigame', 'toss-scale', 'chat-sns', 'booking']) {
      const res = await app.request('/api/blueprints/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domainId }),
      });
      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        ok: boolean;
        evaluation: {
          domain: { id: string; schemas: unknown[]; scalePhases: unknown[] };
          risks: unknown[];
          engineering: {
            erdTables: unknown[];
            erdRelations: unknown[];
            sqlExamples: unknown[];
            techStack: unknown[];
            scalingPlaybook: { dbScalingOrder: unknown[]; bottleneckRecipes: unknown[] };
            devopsPlaybook: { zeroInfraSteps: unknown[]; cicdPipeline: unknown[]; monitoringMetrics: unknown[] };
            architectureAndPatterns: {
              recommendedStyleId: string;
              styleComparisons: unknown[];
              designPatterns: unknown[];
            };
            quiz: Array<{ options: string[]; correctIndex: number }>;
          };
        };
      };
      expect(data.ok).toBe(true);
      expect(data.evaluation.domain.id).toBe(domainId);
      expect(data.evaluation.domain.schemas.length).toBeGreaterThanOrEqual(3);
      expect(data.evaluation.domain.scalePhases.length).toBe(3);
      expect(data.evaluation.risks.length).toBeGreaterThanOrEqual(4);
      expect(data.evaluation.engineering.erdTables.length).toBe(4);
      expect(data.evaluation.engineering.erdRelations.length).toBe(3);
      expect(data.evaluation.engineering.sqlExamples.length).toBe(3);
      expect(data.evaluation.engineering.techStack.length).toBe(3);
      expect(data.evaluation.engineering.scalingPlaybook.dbScalingOrder.length).toBe(5);
      expect(data.evaluation.engineering.scalingPlaybook.bottleneckRecipes.length).toBe(3);
      expect(data.evaluation.engineering.devopsPlaybook.zeroInfraSteps.length).toBe(3);
      expect(data.evaluation.engineering.devopsPlaybook.cicdPipeline.length).toBeGreaterThanOrEqual(4);
      expect(data.evaluation.engineering.devopsPlaybook.monitoringMetrics.length).toBe(3);
      expect(data.evaluation.engineering.architectureAndPatterns.styleComparisons.length).toBe(4);
      expect(data.evaluation.engineering.architectureAndPatterns.designPatterns.length).toBe(4);
      expect(data.evaluation.engineering.quiz.length).toBe(3);
      for (const q of data.evaluation.engineering.quiz) {
        expect(q.options.length).toBe(3);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(3);
      }
    }

    const badRes = await app.request('/api/blueprints/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domainId: 'unknown-service' }),
    });
    expect(badRes.status).toBe(400);
  });
});
