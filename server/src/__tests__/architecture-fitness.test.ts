import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { BLUEPRINT_CATALOG, BLUEPRINT_ORDER } from '../stages/blueprints/catalog.js';
import { evaluateBlueprint } from '../stages/blueprints/evaluator.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, '../../..');

function listSourceFiles(dirPath: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dirPath)) return results;

  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...listSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function extractImportSpecifiers(source: string): string[] {
  const specs: string[] = [];
  const regex = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  for (const match of source.matchAll(regex)) {
    if (match[1]) specs.push(match[1]);
  }
  return specs;
}

describe('Architecture Fitness Functions (Executable Design Invariants)', () => {
  it('enforces strict unidirectional workspace DAG: shared <- server, shared <- web (zero cross-imports)', () => {
    const sharedFiles = listSourceFiles(path.join(repoRoot, 'shared/src'));
    const serverFiles = listSourceFiles(path.join(repoRoot, 'server/src'));
    const webFiles = listSourceFiles(path.join(repoRoot, 'web/src'));

    expect(sharedFiles.length).toBeGreaterThan(0);
    expect(serverFiles.length).toBeGreaterThan(0);
    expect(webFiles.length).toBeGreaterThan(0);

    const violations: string[] = [];

    for (const file of sharedFiles) {
      const specs = extractImportSpecifiers(fs.readFileSync(file, 'utf8'));
      for (const spec of specs) {
        if (/(?:^|\/)(?:server|web)(?:\/|$)|^react$|^hono(?:\/|$)/.test(spec)) {
          violations.push(`shared must remain framework/workspace-free: ${path.relative(repoRoot, file)} -> ${spec}`);
        }
      }
    }

    for (const file of serverFiles) {
      const specs = extractImportSpecifiers(fs.readFileSync(file, 'utf8'));
      for (const spec of specs) {
        if (/(?:^|\/)web(?:\/|$)|@backend-visual-lab\/web/.test(spec)) {
          violations.push(`server must never import web: ${path.relative(repoRoot, file)} -> ${spec}`);
        }
      }
    }

    for (const file of webFiles) {
      const specs = extractImportSpecifiers(fs.readFileSync(file, 'utf8'));
      for (const spec of specs) {
        if (/(?:^|\/)server(?:\/|$)|@backend-visual-lab\/server/.test(spec)) {
          violations.push(`web must never import server: ${path.relative(repoRoot, file)} -> ${spec}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('enforces Single Source of Truth for core contracts (no duplicate DTO declarations in server or web)', () => {
    const guardedInterfaces = [
      'BlueprintEvaluation',
      'DomainSummary',
      'UiQualityViolation',
      'ApiErrorResponse',
      'HealthResponse',
    ];

    const nonSharedFiles = [
      ...listSourceFiles(path.join(repoRoot, 'server/src')),
      ...listSourceFiles(path.join(repoRoot, 'web/src')),
    ];

    const duplicates: string[] = [];
    for (const file of nonSharedFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const iface of guardedInterfaces) {
        const declRegex = new RegExp(`\\bexport\\s+interface\\s+${iface}\\b`);
        if (declRegex.test(content)) {
          duplicates.push(`${path.relative(repoRoot, file)} re-declares interface ${iface}`);
        }
      }
    }

    expect(duplicates).toEqual([]);
  });

  it('keeps ServerConfig environment variables in 100% parity with .env.example and required env files', () => {
    const requiredFiles = [
      '.env.example',
      '.nvmrc',
      '.editorconfig',
      '.gitattributes',
      '.gitignore',
      'Dockerfile',
      '.dockerignore',
      'docker-compose.yml',
      '.github/workflows/ci.yml',
      'docs/ARCHITECTURE.md',
    ];
    for (const rel of requiredFiles) {
      expect(fs.existsSync(path.join(repoRoot, rel)), `Missing standard file: ${rel}`).toBe(true);
    }

    const envConfigSource = fs.readFileSync(
      path.join(repoRoot, 'server/src/config/env.ts'),
      'utf8',
    );
    const envExampleSource = fs.readFileSync(path.join(repoRoot, '.env.example'), 'utf8');
    const gitignoreSource = fs.readFileSync(path.join(repoRoot, '.gitignore'), 'utf8');

    const referencedEnvKeys = new Set<string>();
    for (const match of envConfigSource.matchAll(/\benv\.([A-Z][A-Z0-9_]+)\b/g)) {
      if (match[1]) referencedEnvKeys.add(match[1]);
    }

    expect(referencedEnvKeys.size).toBeGreaterThanOrEqual(5);
    for (const key of referencedEnvKeys) {
      const keyLineRegex = new RegExp(`^${key}=`, 'm');
      expect(
        keyLineRegex.test(envExampleSource),
        `Env var ${key} read by server/src/config/env.ts is missing from .env.example`,
      ).toBe(true);
    }

    expect(gitignoreSource).toMatch(/^\.env$/m);
    expect(gitignoreSource).toMatch(/^!\.env\.example$/m);
  });

  it('verifies referential integrity across all 6 domain blueprints (nodes, edges, requirements, ERD, quizzes, stage links)', () => {
    expect(BLUEPRINT_ORDER).toHaveLength(6);

    const issues: string[] = [];

    for (const domainId of BLUEPRINT_ORDER) {
      const def = BLUEPRINT_CATALOG[domainId];
      const nodeIds = new Set(def.nodes.map((n) => n.id));
      const edgeIds = new Set(def.edges.map((e) => e.id));
      const reqIds = new Set(def.requirements.map((r) => r.id));

      for (const edge of def.edges) {
        if (!nodeIds.has(edge.from)) {
          issues.push(`${domainId}: edge ${edge.id} references missing from-node "${edge.from}"`);
        }
        if (!nodeIds.has(edge.to)) {
          issues.push(`${domainId}: edge ${edge.id} references missing to-node "${edge.to}"`);
        }
      }

      for (const req of def.requirements) {
        if (req.relatedStageId < 0 || req.relatedStageId > 7) {
          issues.push(`${domainId}: requirement ${req.id} has invalid relatedStageId ${req.relatedStageId}`);
        }
        for (const nid of req.activatesNodeIds) {
          if (!nodeIds.has(nid)) {
            issues.push(`${domainId}: requirement ${req.id} activates missing node "${nid}"`);
          }
        }
        for (const eid of req.activatesEdgeIds) {
          if (!edgeIds.has(eid)) {
            issues.push(`${domainId}: requirement ${req.id} activates missing edge "${eid}"`);
          }
        }
      }

      for (const defReq of def.defaultRequirements) {
        if (!reqIds.has(defReq)) {
          issues.push(`${domainId}: defaultRequirement "${defReq}" not found in requirements`);
        }
      }

      const evaluation = evaluateBlueprint(
        domainId,
        def.requirements.map((r) => r.id),
      );
      const erdTableIds = new Set(evaluation.engineering.erdTables.map((t) => t.id));
      for (const rel of evaluation.engineering.erdRelations) {
        if (!erdTableIds.has(rel.fromTableId) || !erdTableIds.has(rel.toTableId)) {
          issues.push(`${domainId}: ERD relation ${rel.id} points to missing table`);
        }
      }

      expect(evaluation.engineering.quiz.length).toBeGreaterThanOrEqual(3);
      for (const q of evaluation.engineering.quiz) {
        if (q.correctIndex < 0 || q.correctIndex >= q.options.length) {
          issues.push(`${domainId}: quiz ${q.id} has out-of-bounds correctIndex ${q.correctIndex}`);
        }
        if (!q.explanation.trim()) {
          issues.push(`${domainId}: quiz ${q.id} has empty explanation`);
        }
      }
    }

    expect(issues).toEqual([]);
  });

  it('enforces UI view modularity ceiling (no React view monolith > 750 lines)', () => {
    const viewFiles = listSourceFiles(path.join(repoRoot, 'web/src/stages')).filter((f) =>
      f.endsWith('View.tsx'),
    );
    expect(viewFiles.length).toBeGreaterThanOrEqual(10);

    const oversized: string[] = [];
    for (const file of viewFiles) {
      const lineCount = fs.readFileSync(file, 'utf8').split(/\r?\n/).length;
      if (lineCount > 750) {
        oversized.push(`${path.relative(repoRoot, file)} has ${lineCount} lines (> 750)`);
      }
    }

    expect(oversized).toEqual([]);
  });
});
