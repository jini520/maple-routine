/** 시트의 폭 상한 · 옆 간격과 바텀시트의 핸들 띠 높이. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값 */

import { isTabletLayout, type ScreenLayout } from '../../../lib/resolve-screen-layout'
import { SHEET_SIDE_GAP_PX } from './bottom-sheet-drag'

/** 바형 폰 · 오른쪽 레일 화면의 시트 최대 너비 */
const SHEET_MAX_WIDTH = 448

/** 태블릿의 시트 최대 너비. 안드로이드 Material 3 아래 시트의 기본 최대 폭 */
const TABLET_SHEET_MAX_WIDTH = 640

/** 시트 최대 너비. 화면이 이보다 넓으면 중앙 정렬로 남는다. */
export function sheetMaxWidthPx(layout: Pick<ScreenLayout, 'kind'>): number {
  return isTabletLayout(layout) ? TABLET_SHEET_MAX_WIDTH : SHEET_MAX_WIDTH
}

/** 시트와 콘텐츠 양옆 사이. 넓은 화면은 폭이 상한을 넘지 않게 더 띄운다. 위 · 아래 시트가 함께 쓴다. */
export function sheetSideGapPx(layout: Pick<ScreenLayout, 'kind' | 'contentWidthPx'>): number {
  return Math.max(SHEET_SIDE_GAP_PX, (layout.contentWidthPx - sheetMaxWidthPx(layout)) / 2)
}

/** 그랩 핸들이 차지하는 높이. 스크롤 내용의 `paddingTop` 이 이 값을 되돌려 준다. */
export const HANDLE_HEIGHT = 24
