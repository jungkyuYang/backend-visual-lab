import type { DomainId } from '@backend-visual-lab/shared';

export type {
  ArchitectQuizQuestion as ArchitectQuizItem,
  ArchitectureDecisionDelta,
  ArchitectureStyleComparison as ArchitectureStyleItem,
  ArchitectureStyleId,
  BlueprintEvaluation,
  BottleneckRecipe,
  DesignPatternCriteria as DesignPatternItem,
  DevopsStageSpec as DevopsStageItem,
  DomainEngineeringPack,
  DomainId,
  DomainSummary,
  ErdColumnSpec as ErdColumnItem,
  ErdRelation as ErdRelationItem,
  ErdTableBox as ErdTableItem,
  EvaluatedEdge as BlueprintEdgeItem,
  EvaluatedNode as BlueprintNodeItem,
  EvaluatedRisk,
  RequirementSummary as RequirementOption,
  ScalePhaseSpec,
  SqlQueryExample,
  TableSchemaSpec,
  TechStackChoice,
} from '@backend-visual-lab/shared';

export type GuideStep = 1 | 2 | 3 | 4 | 5 | 6;
export type ViewMode = 'guided' | 'all';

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
