/** 거래 내역에서 필터가 목록 왼쪽에 설 때의 폭과, 목록을 내릴 때 따라 내려오는 양. 앱 화면과 브라우저 판이 함께 쓴다 */
import { isTabletLayout, type ScreenLayout } from '../../lib/resolve-screen-layout'

/** 필터가 목록 왼쪽에 서는 가장 좁은 화면 폭. 웹 거래 내역과 같은 값 */
const SIDE_FILTER_MIN_WIDTH_PX = 800

/** 따라 내려온 필터와 상태 바 사이. 머리글과 필터 사이(`ScreenScroll` 의 콘텐츠 간격)와 같다 */
export const FILTER_TOP_GAP_PX = 8

/**
 * 목록 왼쪽에 서는 필터의 폭
 * @returns 필터가 목록 위에 서는 화면이면 `null`
 */
export function sideFilterWidthPx(layout: ScreenLayout): number | null {
  if (!isTabletLayout(layout) || layout.contentWidthPx < SIDE_FILTER_MIN_WIDTH_PX) return null
  return layout.kind === 'wide' ? 340 : 252
}

/**
 * 왼쪽 필터가 목록을 따라 내려오는 양(px)
 * @param restScrollY 필터가 제자리에 있는 마지막 스크롤 위치
 */
export function filterOffsetPx(scrollY: number, restScrollY: number): number {
  'worklet'
  return Math.max(0, scrollY - restScrollY)
}
