/** 인벤토리 격자의 치수와 한 줄에 드는 칸 수. 앱 화면과 브라우저 판이 함께 쓴다 */
import { isTabletLayout, type ScreenLayout } from '../../lib/resolve-screen-layout'

/** 칸 사이 */
export const GRID_GAP_PX = 6
/** 판의 안쪽 여백 */
export const GRID_PADDING_PX = 10

const PHONE_COLUMNS = 5
/** 태블릿 칸의 가장 작은 변. 폰의 칸(약 63)과 비슷해 그림 · 개수 · 얼굴이 폰과 같은 크기로 든다 */
const TABLET_CELL_MIN_PX = 64

/** 한 줄의 칸 수. 폰은 다섯이고, 태블릿은 칸이 64 보다 작아지지 않는 가장 많은 수 */
export function inventoryColumnsOf(layout: Pick<ScreenLayout, 'kind' | 'bodyWidthPx'>): number {
  if (!isTabletLayout(layout)) return PHONE_COLUMNS
  return Math.floor((layout.bodyWidthPx - GRID_PADDING_PX * 2 + GRID_GAP_PX) / (TABLET_CELL_MIN_PX + GRID_GAP_PX))
}

/**
 * 칸의 한 변(px)
 * @returns 태블릿은 1/64 단위로 내린 값. Yoga 가 32비트 소수로 칸을 더하다 판 폭을 넘기면 마지막 칸이 다음 줄로 밀린다
 */
export function inventoryCellSizeOf(gridWidthPx: number, columns: number): number {
  const size = (gridWidthPx - GRID_PADDING_PX * 2 - GRID_GAP_PX * (columns - 1)) / columns
  return columns === PHONE_COLUMNS ? size : Math.floor(size * 64) / 64
}
