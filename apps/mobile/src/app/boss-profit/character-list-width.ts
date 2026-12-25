import { CARD_COLUMN_MIN_WIDTH_PX, isTabletLayout, type ScreenLayout } from '../../lib/resolve-screen-layout'

/** 목록과 오른쪽 카드 사이. 화면의 `gap-3` 과 같은 값 */
const COLUMN_GAP_PX = 12

/**
 * 태블릿 왼쪽 캐릭터 목록의 폭. 오른쪽 카드가 나머지를 쓴다.
 * @returns 두 칸으로 나누지 않으면 없다. 폰이거나, 오른쪽 카드에 남는 폭이 보스 줄의 금액을 담기에 좁은 태블릿이다
 */
export function characterListWidth(layout: Pick<ScreenLayout, 'kind' | 'bodyWidthPx'>): number | undefined {
  if (!isTabletLayout(layout)) return undefined
  const width = layout.kind === 'wide' ? 340 : 252
  return layout.bodyWidthPx - width - COLUMN_GAP_PX >= CARD_COLUMN_MIN_WIDTH_PX ? width : undefined
}
