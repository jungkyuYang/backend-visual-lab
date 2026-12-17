export interface BoundingBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LabelFitSample {
  selector: string;
  text: string;
  scrollWidth: number;
  clientWidth: number;
}

export interface ScreenSnapshotInput {
  viewName: string;
  innerWidth: number;
  scrollWidth: number;
  ariaCurrentValid: boolean;
  hasOfflineBanner: boolean;
  footerPrimaryCtaTexts: string[];
  labels: LabelFitSample[];
  svgNodeBoxes: BoundingBox[];
  svgEdgeLabelBoxes: BoundingBox[];
}

export interface UiQualityViolation {
  rule:
    | 'HORIZONTAL_OVERFLOW'
    | 'TEXT_TRUNCATION'
    | 'COMPETING_PRIMARY_CTA'
    | 'SVG_LABEL_NODE_COLLISION'
    | 'ARIA_CURRENT_MISSING'
    | 'SERVER_OFFLINE';
  viewName: string;
  detail: string;
}

export function boxesOverlap(a: BoundingBox, b: BoundingBox, minOverlapPx = 4): boolean {
  const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return overlapX > minOverlapPx && overlapY > minOverlapPx;
}

export function evaluateUiQualitySnapshot(input: ScreenSnapshotInput): UiQualityViolation[] {
  const violations: UiQualityViolation[] = [];

  if (input.hasOfflineBanner) {
    violations.push({
      rule: 'SERVER_OFFLINE',
      viewName: input.viewName,
      detail: 'API 오프라인 배너가 노출되었습니다.',
    });
  }

  if (!input.ariaCurrentValid) {
    violations.push({
      rule: 'ARIA_CURRENT_MISSING',
      viewName: input.viewName,
      detail: '활성 네비게이션 버튼에 aria-current="page"가 누락되었습니다.',
    });
  }

  if (input.scrollWidth > input.innerWidth) {
    violations.push({
      rule: 'HORIZONTAL_OVERFLOW',
      viewName: input.viewName,
      detail: `가로 넘침 발생: scrollWidth(${input.scrollWidth}) > innerWidth(${input.innerWidth})`,
    });
  }

  for (const label of input.labels) {
    if (label.clientWidth > 0 && label.scrollWidth > label.clientWidth + 2) {
      violations.push({
        rule: 'TEXT_TRUNCATION',
        viewName: input.viewName,
        detail: `텍스트 잘림 감지 (${label.selector}): "${label.text}" (scrollWidth ${label.scrollWidth} > clientWidth ${label.clientWidth})`,
      });
    }
  }

  if (input.footerPrimaryCtaTexts.length > 1) {
    violations.push({
      rule: 'COMPETING_PRIMARY_CTA',
      viewName: input.viewName,
      detail: `하단 영역에 주 CTA(.btn.primary)가 ${input.footerPrimaryCtaTexts.length}개 경쟁합니다: [${input.footerPrimaryCtaTexts.join(' | ')}]`,
    });
  }

  for (const edgeBox of input.svgEdgeLabelBoxes) {
    for (const nodeBox of input.svgNodeBoxes) {
      if (boxesOverlap(edgeBox, nodeBox, 4)) {
        violations.push({
          rule: 'SVG_LABEL_NODE_COLLISION',
          viewName: input.viewName,
          detail: `SVG 화살표 라벨("${edgeBox.id}")이 노드 박스("${nodeBox.id}")와 겹칩니다.`,
        });
      }
    }
  }

  return violations;
}
