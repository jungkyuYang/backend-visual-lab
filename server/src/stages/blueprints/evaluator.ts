import { BLUEPRINT_CATALOG, BLUEPRINT_ORDER } from './catalog.js';
import { ENGINEERING_PACKS } from './engineering-packs.js';
import {
  EXTRA_ARCHITECTURE_AND_PATTERNS,
  EXTRA_ENGINEERING_PACKS,
} from './extra-domains.js';
import { ARCHITECTURE_AND_PATTERNS_PACKS } from './patterns-packs.js';
import { ARCHITECT_QUIZ_PACKS } from './quiz-packs.js';
import type {
  ArchitectureDecisionDelta,
  BlueprintEvaluation,
  ComplexityTier,
  DomainId,
  EvaluatedEdge,
  EvaluatedNode,
  EvaluatedRisk,
} from './types.js';

export function isValidDomainId(value: unknown): value is DomainId {
  return typeof value === 'string' && value in BLUEPRINT_CATALOG;
}

export function listBlueprints() {
  return BLUEPRINT_ORDER.map((id) => {
    const def = BLUEPRINT_CATALOG[id];
    return {
      id: def.id,
      badge: def.badge,
      title: def.title,
      userRequestQuote: def.userRequestQuote,
      oneLineEssence: def.oneLineEssence,
      readWriteRatio: def.readWriteRatio,
      topPriority: def.topPriority,
      defaultRequirements: def.defaultRequirements,
      requirements: def.requirements,
    };
  });
}

export function evaluateBlueprint(
  domainId: DomainId,
  requestedRequirementIds?: readonly string[],
): BlueprintEvaluation {
  const def = BLUEPRINT_CATALOG[domainId];
  const validReqMap = new Map(def.requirements.map((req) => [req.id, req]));

  const sourceIds =
    requestedRequirementIds !== undefined ? requestedRequirementIds : def.defaultRequirements;

  const enabledSet = new Set<string>();
  for (const id of sourceIds) {
    if (validReqMap.has(id)) {
      enabledSet.add(id);
    }
  }
  const enabledRequirements = def.requirements
    .filter((req) => enabledSet.has(req.id))
    .map((req) => req.id);

  const nodes: EvaluatedNode[] = def.nodes.map((node) => {
    const matchedReqs = node.triggeredBy.filter((reqId) => enabledSet.has(reqId));
    const active = node.alwaysOn || matchedReqs.length > 0;
    const activatedByLabels = matchedReqs
      .map((reqId) => validReqMap.get(reqId)?.shortTag)
      .filter((label): label is string => Boolean(label));

    return {
      ...node,
      active,
      activatedByLabels,
    };
  });

  const activeNodeSet = new Set(nodes.filter((n) => n.active).map((n) => n.id));
  const nodeZoneMap = new Map(nodes.map((n) => [n.id, n.zone]));
  const hasActiveEdgeZone = nodes.some((n) => n.active && n.zone === 'edge');

  const edges: EvaluatedEdge[] = def.edges.map((edge) => {
    const reqActive =
      edge.alwaysOn || edge.triggeredBy.some((reqId) => enabledSet.has(reqId));
    const endpointsActive = activeNodeSet.has(edge.from) && activeNodeSet.has(edge.to);
    const isDirectClientToAppBypass =
      edge.alwaysOn &&
      nodeZoneMap.get(edge.from) === 'client' &&
      nodeZoneMap.get(edge.to) === 'app';

    return {
      ...edge,
      active: reqActive && endpointsActive && !(hasActiveEdgeZone && isDirectClientToAppBypass),
    };
  });

  const decisions: ArchitectureDecisionDelta[] = def.requirements
    .filter((req) => enabledSet.has(req.id))
    .map((req) => ({
      requirementId: req.id,
      requirementLabel: req.label,
      whyItChangesDesign: req.whyItChangesDesign,
      addedComponents: req.addedComponents,
      tradeOff: req.tradeOff,
      relatedStageId: req.relatedStageId,
    }));

  const risks: EvaluatedRisk[] = def.risks
    .map((risk) => ({
      ...risk,
      amplified:
        risk.triggeredBy.length === 0 ||
        risk.triggeredBy.some((reqId) => enabledSet.has(reqId)),
    }))
    .sort((a, b) => Number(b.amplified) - Number(a.amplified));

  let complexityTier: ComplexityTier;
  let complexityLabel: string;
  let complexitySummary: string;

  if (enabledRequirements.length === 0) {
    complexityTier = 'mvp-single';
    complexityLabel = 'Phase 1 · MVP 단일 서버 구조';
    complexitySummary =
      '추가 요구사항을 끄면 "클라이언트 → API 서버 → DB"의 가장 단순한 뼈대만 남습니다. 초기 100명 규모는 여기서 시작하는 게 정답입니다.';
  } else if (enabledRequirements.length <= 2) {
    complexityTier = 'growth-hardened';
    complexityLabel = 'Phase 2 · 실서비스 방어 강화 구조';
    complexitySummary = `선택한 ${enabledRequirements.length}개 요구사항 때문에 단순 CRUD를 넘어 락·멱등성·캐시/인덱스 방어막이 추가되었습니다.`;
  } else {
    complexityTier = 'distributed-scale';
    complexityLabel = 'Phase 3 · 대규모 분산 · 장애 격리 구조';
    complexitySummary = `선택한 ${enabledRequirements.length}개 고난도 요구사항이 모두 켜져 대기열·격리·복제·비동기 버스까지 동원된 시니어급 아키텍처입니다.`;
  }

  const allEngineering = {
    ...ENGINEERING_PACKS,
    ...EXTRA_ENGINEERING_PACKS,
  };
  const allArchPatterns = {
    ...ARCHITECTURE_AND_PATTERNS_PACKS,
    ...EXTRA_ARCHITECTURE_AND_PATTERNS,
  };

  return {
    domain: {
      id: def.id,
      badge: def.badge,
      title: def.title,
      userRequestQuote: def.userRequestQuote,
      oneLineEssence: def.oneLineEssence,
      kidMetaphorTitle: def.kidMetaphorTitle,
      kidMetaphorDetail: def.kidMetaphorDetail,
      readWriteRatio: def.readWriteRatio,
      topPriority: def.topPriority,
      schemas: def.schemas,
      scalePhases: def.scalePhases,
    },
    enabledRequirements,
    complexityTier,
    complexityLabel,
    complexitySummary,
    activeNodeCount: activeNodeSet.size,
    totalNodeCount: nodes.length,
    nodes,
    edges,
    decisions,
    risks,
    engineering: {
      ...allEngineering[domainId],
      architectureAndPatterns: allArchPatterns[domainId],
      quiz: ARCHITECT_QUIZ_PACKS[domainId],
    },
  };
}
