/** 스케줄러 두 화면과 컨텐츠 관리의 태블릿 배치. 앱과 디자인 시스템의 브라우저 판이 함께 읽는다 */
import type { ScreenLayout } from '../../lib/resolve-screen-layout'

/** 판 왼쪽에 서는 머리의 폭 */
export const BOARD_HEAD_WIDTH_PX = 136

/** 머리를 판 왼쪽에 두는 가장 좁은 폭. 이보다 좁으면 카드에 남는 폭이 모자라 판 위 한 줄로 올린다 */
const SIDE_HEAD_MIN_WIDTH_PX = 800

/** 한 줄에 놓는 카드 수. 폰은 하나다 */
export function schedulerCardColumns(layout: Pick<ScreenLayout, 'kind'>): number {
  if (layout.kind === 'wide') return 3
  return layout.kind === 'mid' ? 2 : 1
}

/** 판 머리가 왼쪽에 서는가. 아니면 판 위 한 줄이다 */
export function hasSideHead(layout: Pick<ScreenLayout, 'contentWidthPx'>): boolean {
  return layout.contentWidthPx >= SIDE_HEAD_MIN_WIDTH_PX
}

/** 가로 태블릿의 보스 관리에서 왼쪽에 서는 캐릭터 목록의 폭 */
export const MANAGE_CHARACTER_LIST_WIDTH_PX = 360
