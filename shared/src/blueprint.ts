export type DomainId =
  | 'ecommerce'
  | 'payment'
  | 'minigame'
  | 'toss-scale'
  | 'chat-sns'
  | 'booking';

export type ArchitectureZone = 'client' | 'edge' | 'app' | 'async' | 'data';

export type ComplexityTier = 'mvp-single' | 'growth-hardened' | 'distributed-scale';

export interface RequirementSummary {
  id: string;
  label: string;
  shortTag: string;
  userPromptQuote: string;
  whyItChangesDesign: string;
  addedComponents: string[];
  tradeOff: string;
  relatedStageId: number;
}

export interface RequirementOption extends RequirementSummary {
  activatesNodeIds: string[];
  activatesEdgeIds: string[];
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

export interface ErdColumnSpec {
  name: string;
  type: string;
  key?: 'PK' | 'FK' | 'UQ' | 'IDX';
}

export interface ErdTableBox {
  id: string;
  tableName: string;
  roleLabel: string;
  x: number;
  y: number;
  columns: ErdColumnSpec[];
}

export interface ErdRelation {
  id: string;
  fromTableId: string;
  toTableId: string;
  cardinality: '1:N' | '1:1' | 'N:1' | 'ASYNC';
  label: string;
}

export interface SqlQueryExample {
  id: string;
  kind: 'DDL' | 'TX' | 'QUERY' | 'OPS';
  title: string;
  purpose: string;
  sql: string;
  kidExplanation: string;
  antiPatternWarning: string;
}

export interface TechStackChoice {
  category: string;
  recommended: string;
  alternatives: string;
  selectionCriteria: string;
  avoidMistake: string;
}

export interface BottleneckRecipe {
  symptom: string;
  wrongReaction: string;
  rightPrescription: string;
  strategy: 'Scale-Up' | 'Scale-Out' | 'DB/Cache' | 'Async/Isolate';
}

export interface ScalingPlaybook {
  scaleUpSummary: string;
  scaleOutSummary: string;
  domainScaleStrategy: string;
  dbScalingOrder: string[];
  bottleneckRecipes: BottleneckRecipe[];
}

export interface DevopsStageSpec {
  stage: string;
  toolExample: string;
  whatItChecks: string;
  failureAction: string;
}

export interface DevopsPlaybook {
  zeroInfraHeadline: string;
  zeroInfraSteps: Array<{
    level: string;
    title: string;
    stack: string;
    why: string;
  }>;
  cicdPipeline: DevopsStageSpec[];
  environmentStrategy: string;
  zeroDowntimeDbRule: string;
  monitoringMetrics: Array<{
    metric: string;
    threshold: string;
    whyItMatters: string;
  }>;
  backupAndRollback: string;
  domainSpecialRule: string;
}

export type ArchitectureStyleId = 'layered' | 'modular-monolith' | 'hexagonal' | 'event-msa';

export interface ArchitectureStyleComparison {
  id: ArchitectureStyleId;
  name: string;
  metaphor: string;
  teamAndScale: string;
  bestWhen: string;
  avoidWhen: string;
  pros: string;
  cons: string;
}

export interface DesignPatternCriteria {
  id: string;
  name: string;
  category: '객체/코드 패턴' | '데이터/동시성 패턴' | '분산/복원력 패턴';
  metaphor: string;
  whenToUse: string;
  beforeAfter: string;
  avoidWhen: string;
  relatedStageId?: number;
}

export interface ArchitectureAndPatternsPack {
  recommendedStyleId: ArchitectureStyleId;
  recommendedReason: string;
  nextMigrationTrigger: string;
  styleComparisons: ArchitectureStyleComparison[];
  designPatterns: DesignPatternCriteria[];
}

export interface ArchitectQuizQuestion {
  id: string;
  scenario: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DomainEngineeringPack {
  erdTables: ErdTableBox[];
  erdRelations: ErdRelation[];
  sqlExamples: SqlQueryExample[];
  techStack: TechStackChoice[];
  scalingPlaybook: ScalingPlaybook;
  devopsPlaybook: DevopsPlaybook;
  architectureAndPatterns: ArchitectureAndPatternsPack;
  quiz: ArchitectQuizQuestion[];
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

export interface DomainSummary {
  id: DomainId;
  badge: string;
  title: string;
  userRequestQuote: string;
  oneLineEssence: string;
  readWriteRatio: string;
  topPriority: string;
  defaultRequirements: string[];
  requirements: RequirementSummary[];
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
  engineering: DomainEngineeringPack;
}
