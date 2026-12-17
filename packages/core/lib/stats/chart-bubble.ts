/**
 * 통계 차트 말풍선의 자리. 추이 막대와 누적 점을 고르면 뜨는 말풍선이 차트 칸 안에 서는 곳과 꼬리가 붙는 변을 낸다. 앱 카드와 웹 카드가
 * 같은 자리에 띄운다.
 */
import { CARET_HEIGHT, CARET_OVERLAP, CARET_WIDTH, centerBubble, sideBubble } from '../popover-anchor'

/** 꼬리 끝과 막대 · 점 사이 */
export const CHART_BUBBLE_GAP = 4
/** 꼬리가 말풍선 끝에서 띄우는 거리. 말풍선 모서리 반경 10 의 둥근 곳을 피한다 */
export const CHART_BUBBLE_CARET_INSET = 8

/** 꼬리가 붙는 변과 그 변을 따라 선 자리. 말풍선이 막대 위에 서면 아래 변, 옆에 서면 막대 쪽 변이다 */
export type ChartBubbleCaret = { readonly edge: 'bottom'; readonly left: number } | { readonly edge: 'left' | 'right'; readonly top: number }

export interface ChartBubblePlacement {
  /** 차트 칸 기준 말풍선 left · top */
  readonly left: number
  readonly top: number
  readonly caret: ChartBubbleCaret
}

interface Size {
  readonly width: number
  readonly height: number
}

/**
 * 추이 말풍선 자리. 막대 위끝 위에 상자와 꼬리가 들어갈 자리가 차트 칸 안에 있으면 막대 위에 서서 꼬리가 막대 가운데를 가리킨다.
 * 없으면 막대 옆에 서서 꼬리 윗변을 막대 위끝에 맞춘다. 가장 높은 막대는 늘 옆이다.
 *
 * @example trendBubbleAt({ chartWidth: width, chartHeight: CHART_HEIGHT, barCenterX, barWidth, barTop, size: bubbleSize ?? { width: 0, height: 0 } })
 */
export function trendBubbleAt(input: {
  readonly chartWidth: number
  readonly chartHeight: number
  readonly barCenterX: number
  readonly barWidth: number
  /** 막대 위끝. 음수 막대는 0 선이다 */
  readonly barTop: number
  readonly size: Size
}): ChartBubblePlacement {
  const { size } = input
  const aboveTop = input.barTop - CHART_BUBBLE_GAP - (CARET_HEIGHT - CARET_OVERLAP) - size.height
  if (aboveTop >= 0) {
    const { left, caretLeft } = centerBubble({
      containerWidth: input.chartWidth,
      anchorCenterX: input.barCenterX,
      bubbleWidth: size.width,
      caretSize: CARET_WIDTH,
      caretInset: CHART_BUBBLE_CARET_INSET,
    })
    return { left, top: aboveTop, caret: { edge: 'bottom', left: caretLeft } }
  }
  return pointBubbleAt({
    chartWidth: input.chartWidth,
    chartHeight: input.chartHeight,
    anchorLeft: input.barCenterX - input.barWidth / 2,
    anchorRight: input.barCenterX + input.barWidth / 2,
    anchorY: input.barTop + CARET_WIDTH / 2,
    size,
  })
}

/**
 * 앵커 옆에 서는 말풍선 자리. 누적 점의 말풍선이고, 추이 막대 위에 자리가 없을 때도 쓴다. 왼쪽을 먼저 쓰고, 꼬리는 앵커 쪽 변에 붙는다.
 *
 * @example pointBubbleAt({ chartWidth: width, chartHeight: CHART_HEIGHT, anchorLeft: x - POINT_RADIUS, anchorRight: x + POINT_RADIUS, anchorY: y, size })
 */
export function pointBubbleAt(input: {
  readonly chartWidth: number
  readonly chartHeight: number
  readonly anchorLeft: number
  readonly anchorRight: number
  /** 꼬리가 가리킬 높이 */
  readonly anchorY: number
  readonly size: Size
}): ChartBubblePlacement {
  const side = sideBubble({
    containerWidth: input.chartWidth,
    containerHeight: input.chartHeight,
    anchorLeft: input.anchorLeft,
    anchorRight: input.anchorRight,
    anchorY: input.anchorY,
    bubbleWidth: input.size.width,
    bubbleHeight: input.size.height,
    gap: CHART_BUBBLE_GAP,
    caretInset: CHART_BUBBLE_CARET_INSET,
  })
  return { left: side.left, top: side.top, caret: { edge: side.side === 'left' ? 'right' : 'left', top: side.caretTop } }
}
