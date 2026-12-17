export type DomainId = 'ecommerce' | 'payment' | 'minigame' | 'toss-scale';

export type ArchitectureZone = 'client' | 'edge' | 'app' | 'async' | 'data';

export type ComplexityTier = 'mvp-single' | 'growth-hardened' | 'distributed-scale';

export interface RequirementOption {
  id: string;
  label: string;
  shortTag: string;
  userPromptQuote: string;
  whyItChangesDesign: string;
  addedComponents: string[];
  tradeOff: string;
  activatesNodeIds: string[];
  activatesEdgeIds: string[];
  relatedStageId: number;
}

export interface BlueprintNodeSpec {
  id: string;
  zone: ArchitectureZone;
  title: string;
  subtitle: string;
  metaphor: string;
  alwaysOn: boolean;
  /** Which requirement IDs activate this node (if not alwaysOn) */
  triggeredBy: string[];
  relatedStageId?: number;
  x: number;
  y: number;
}

export interface BlueprintEdgeSpec {
  id: string;
  from: string;
  to: string;
  label: string;
  alwaysOn: boolean;
  triggeredBy: string[];
  kind: 'sync' | 'async' | 'cache' | 'protect';
}

export interface RiskAndDefense {
  id: string;
  severity: 'critical' | 'high';
  trapTitle: string;
  whatGoesWrong: string;
  mustHandleTitle: string;
  mustHandleDetail: string;
  /** Empty means always relevant to this domain; otherwise highlighted when any listed requirement is ON */
  triggeredBy: string[];
  relatedStageId: number;
  relatedStageLabel: string;
}

export interface TableSchemaSpec {
  tableName: string;
  purpose: string;
  columns: string[];
  keyDesignNote: string;
}

export interface ScalePhaseSpec {
  phase: 'Phase 1 · MVP' | 'Phase 2 · 성장기' | 'Phase 3 · 대형 스케일';
  trafficLabel: string;
  architectureSummary: string;
  doNow: string;
  doNotOverEngineer: string;
}

export interface DomainBlueprintDefinition {
  id: DomainId;
  badge: string;
  title: string;
  userRequestQuote: string;
  oneLineEssence: string;
  kidMetaphorTitle: string;
  kidMetaphorDetail: string;
  readWriteRatio: string;
  topPriority: string;
  defaultRequirements: string[];
  requirements: RequirementOption[];
  nodes: BlueprintNodeSpec[];
  edges: BlueprintEdgeSpec[];
  schemas: TableSchemaSpec[];
  risks: RiskAndDefense[];
  scalePhases: ScalePhaseSpec[];
}

export interface EvaluatedNode extends BlueprintNodeSpec {
  active: boolean;
  activatedByLabels: string[];
}

export interface EvaluatedEdge extends BlueprintEdgeSpec {
  active: boolean;
}

export interface EvaluatedRisk extends RiskAndDefense {
  amplified: boolean;
}

export interface ArchitectureDecisionDelta {
  requirementId: string;
  requirementLabel: string;
  whyItChangesDesign: string;
  addedComponents: string[];
  tradeOff: string;
  relatedStageId: number;
}

export interface BlueprintEvaluation {
  domain: Pick<
    DomainBlueprintDefinition,
    | 'id'
    | 'badge'
    | 'title'
    | 'userRequestQuote'
    | 'oneLineEssence'
    | 'kidMetaphorTitle'
    | 'kidMetaphorDetail'
    | 'readWriteRatio'
    | 'topPriority'
    | 'schemas'
    | 'scalePhases'
  >;
  enabledRequirements: string[];
  complexityTier: ComplexityTier;
  complexityLabel: string;
  complexitySummary: string;
  activeNodeCount: number;
  totalNodeCount: number;
  nodes: EvaluatedNode[];
  edges: EvaluatedEdge[];
  decisions: ArchitectureDecisionDelta[];
  risks: EvaluatedRisk[];
}
