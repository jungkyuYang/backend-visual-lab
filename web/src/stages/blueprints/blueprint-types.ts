import type { ArchitectureStyleId, ArchitectureStyleItem } from '../../components/visuals/ArchitectureDecisionSvg';
import type { BlueprintEdgeItem, BlueprintNodeItem } from '../../components/visuals/BlueprintTopologySvg';
import type { DevopsStageItem } from '../../components/visuals/DevopsPipelineSvg';
import type { ErdRelationItem, ErdTableItem } from '../../components/visuals/ErdModelSvg';

export type DomainId =
  | 'ecommerce'
  | 'payment'
  | 'minigame'
  | 'toss-scale'
  | 'chat-sns'
  | 'booking';

export type GuideStep = 1 | 2 | 3 | 4 | 5 | 6;
export type ViewMode = 'guided' | 'all';

export interface RequirementOption {
  id: string;
  label: string;
  shortTag: string;
  userPromptQuote: string;
  whyItChangesDesign: string;
  addedComponents: string[];
  tradeOff: string;
  relatedStageId: number;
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
  requirements: RequirementOption[];
}

export interface TableSchemaSpec {
  tableName: string;
  purpose: string;
  columns: string[];
  keyDesignNote: string;
}

export interface ScalePhaseSpec {
  phase: string;
  trafficLabel: string;
  architectureSummary: string;
  doNow: string;
  doNotOverEngineer: string;
}

export interface EvaluatedRisk {
  id: string;
  severity: 'critical' | 'high';
  trapTitle: string;
  whatGoesWrong: string;
  mustHandleTitle: string;
  mustHandleDetail: string;
  triggeredBy: string[];
  relatedStageId: number;
  relatedStageLabel: string;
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

export interface DesignPatternItem {
  id: string;
  name: string;
  category: '객체/코드 패턴' | '데이터/동시성 패턴' | '분산/복원력 패턴';
  metaphor: string;
  whenToUse: string;
  beforeAfter: string;
  avoidWhen: string;
  relatedStageId?: number;
}

export interface ArchitectQuizItem {
  id: string;
  scenario: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DomainEngineeringPack {
  erdTables: ErdTableItem[];
  erdRelations: ErdRelationItem[];
  sqlExamples: SqlQueryExample[];
  techStack: TechStackChoice[];
  scalingPlaybook: {
    scaleUpSummary: string;
    scaleOutSummary: string;
    domainScaleStrategy: string;
    dbScalingOrder: string[];
    bottleneckRecipes: BottleneckRecipe[];
  };
  devopsPlaybook: {
    zeroInfraHeadline: string;
    zeroInfraSteps: Array<{
      level: string;
      title: string;
      stack: string;
      why: string;
    }>;
    cicdPipeline: DevopsStageItem[];
    environmentStrategy: string;
    zeroDowntimeDbRule: string;
    monitoringMetrics: Array<{
      metric: string;
      threshold: string;
      whyItMatters: string;
    }>;
    backupAndRollback: string;
    domainSpecialRule: string;
  };
  architectureAndPatterns: {
    recommendedStyleId: ArchitectureStyleId;
    recommendedReason: string;
    nextMigrationTrigger: string;
    styleComparisons: ArchitectureStyleItem[];
    designPatterns: DesignPatternItem[];
  };
  quiz: ArchitectQuizItem[];
}

export interface BlueprintEvaluation {
  domain: {
    id: DomainId;
    badge: string;
    title: string;
    userRequestQuote: string;
    oneLineEssence: string;
    kidMetaphorTitle: string;
    kidMetaphorDetail: string;
    readWriteRatio: string;
    topPriority: string;
    schemas: TableSchemaSpec[];
    scalePhases: ScalePhaseSpec[];
  };
  enabledRequirements: string[];
  complexityTier: 'mvp-single' | 'growth-hardened' | 'distributed-scale';
  complexityLabel: string;
  complexitySummary: string;
  activeNodeCount: number;
  totalNodeCount: number;
  nodes: BlueprintNodeItem[];
  edges: BlueprintEdgeItem[];
  decisions: ArchitectureDecisionDelta[];
  risks: EvaluatedRisk[];
  engineering: DomainEngineeringPack;
}

export const GUIDE_STEPS: ReadonlyArray<{
  step: GuideStep;
  shortTitle: string;
  question: string;
  actionHint: string;
}> = [
  {
    step: 1,
    shortTitle: '서비스·비유',
    question: '어떤 서비스를 만드나요?',
    actionHint: '6개 실전 사례 중 하나를 고르고 1분 비유로 핵심 성격을 잡으세요.',
  },
  {
    step: 2,
    shortTitle: '요구사항·흐름도',
    question: '요구사항이 붙으면 구조가 어떻게 바뀌나요?',
    actionHint: '요구사항을 켜고 끄며 아키텍처 SVG가 실시간으로 진화하는 모습을 확인하세요.',
  },
  {
    step: 3,
    shortTitle: '아키텍처·패턴',
    question: '어떤 틀과 디자인 패턴을 골라야 할까요?',
    actionHint: '이 서비스에 맞는 아키텍처 스타일과 꼭 쓸 패턴 vs 과설계 기준을 확인하세요.',
  },
  {
    step: 4,
    shortTitle: 'DB 설계·SQL',
    question: '테이블(ERD)과 SQL은 어떻게 짜나요?',
    actionHint: '테이블 관계도와 실무에서 바로 쓰는 핵심 SQL 쿼리를 확인하세요.',
  },
  {
    step: 5,
    shortTitle: '함정·방어책',
    question: '초보자가 제일 많이 터뜨리는 사고는?',
    actionHint: '치명적 함정 4가지와 해결법을 보고, 버튼으로 실제 장애 실습에 들어가보세요.',
  },
  {
    step: 6,
    shortTitle: '스택·확장·DevOps',
    question: '무슨 스택으로 키우고, 맨땅에서 어떻게 배포하나요?',
    actionHint: '스택 선정, Scale-Up/Out, 맨땅 DevOps, 그리고 30초 실전 퀴즈로 마무리하세요.',
  },
];

export function shortDomainName(id: DomainId): string {
  switch (id) {
    case 'ecommerce':
      return '쇼핑몰';
    case 'payment':
      return '결제·송금';
    case 'minigame':
      return '웹 게임';
    case 'toss-scale':
      return '토스급';
    case 'chat-sns':
      return '채팅·SNS';
    case 'booking':
      return '티켓팅·예약';
  }
}
