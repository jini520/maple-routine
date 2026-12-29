/**
 * 유틸리티 화면들의 태블릿 열. 앱 화면과 디자인 시스템의 브라우저 판이 같은 수와 폭을 쓴다.
 *
 * RN 을 가져오지 않는 파일인 것은 브라우저 판이 이 값을 베끼지 않고 가져다 쓰기 때문이다.
 */
import { BODY_MAX_WIDTH_PX, CARD_COLUMN_MIN_WIDTH_PX, isTabletLayout, type ScreenLayout } from '../../lib/resolve-screen-layout'

/** 도구 카드 사이. 가로와 세로가 같다 */
export const TOOL_CARD_GAP_PX = 10

/**
 * 도구 카드를 한 줄에 놓는 수. 폰은 하나, 태블릿은 둘이고 본문이 가장 넓은 폭일 때만 셋이다. 그보다 좁은 본문에 셋을 놓으면 설명이 그림에
 * 닿는다. 둘을 놓은 칸도 너무 좁으면 하나다.
 */
export function toolCardColumns(layout: Pick<ScreenLayout, 'kind' | 'bodyWidthPx'>): 1 | 2 | 3 {
  if (!isTabletLayout(layout)) return 1
  if (layout.bodyWidthPx >= BODY_MAX_WIDTH_PX) return 3
  return (layout.bodyWidthPx - TOOL_CARD_GAP_PX) / 2 >= CARD_COLUMN_MIN_WIDTH_PX ? 2 : 1
}

/** 카드 셋이 한 줄에 설 때 카드 `count` 장짜리 분류의 폭. 두 분류의 카드 폭을 같게 맞춘다 */
export function toolGroupWidth(bodyWidthPx: number, count: number): number {
  const card = (bodyWidthPx - TOOL_CARD_GAP_PX * 2) / 3
  return card * count + TOOL_CARD_GAP_PX * (count - 1)
}

/** MASPI 목록 열과 상세 열 사이. 화면의 `gap-4` 와 같은 값 */
const MASPI_COLUMN_GAP_PX = 16

/**
 * 상세를 옆에 둘 때 MASPI 목록 열의 폭. 상세 열이 나머지를 쓴다.
 * @returns 상세를 옆에 두지 않으면 없다. 폰이거나, 상세에 남는 폭이 그래프를 그리기에 좁은 태블릿이다
 */
export function maspiListWidth(layout: Pick<ScreenLayout, 'kind' | 'bodyWidthPx'>): number | undefined {
  if (!isTabletLayout(layout)) return undefined
  const width = layout.kind === 'wide' ? 400 : 320
  return layout.bodyWidthPx - width - MASPI_COLUMN_GAP_PX >= CARD_COLUMN_MIN_WIDTH_PX ? width : undefined
}

/** 넓은 폭의 계산기에서 합계 카드와 캐릭터 목록이 서는 열의 폭 */
export const CALCULATOR_SIDE_WIDTH_PX = 360
