// 인벤토리 격자의 열 수와 칸 크기. 칸을 더한 폭이 판을 넘으면 마지막 칸이 다음 줄로 밀린다.
import { resolveScreenLayout } from '../../../lib/resolve-screen-layout'
import { GRID_GAP_PX, GRID_PADDING_PX, inventoryCellSizeOf, inventoryColumnsOf } from '../inventory-columns'

/** Yoga 처럼 32비트 소수로 더해, 한 줄에 드는 칸 수 */
function fittingColumns(gridWidth: number, size: number): number {
  const inner = Math.fround(gridWidth - GRID_PADDING_PX * 2)
  let used = 0
  let columns = 0
  for (;;) {
    const next = Math.fround(used + Math.fround(size + (columns === 0 ? 0 : GRID_GAP_PX)))
    if (next > inner) return columns
    used = next
    columns += 1
  }
}

describe('inventoryCellSizeOf', () => {
  it('분할 화면처럼 어중간한 태블릿 폭에서도 정한 수의 칸이 한 줄에 든다', () => {
    const wrapped = Array.from({ length: 6400 }, (_, index) => 600 + index / 8).filter((windowWidthPx) => {
      const layout = resolveScreenLayout({ windowWidthPx, windowHeightPx: 900, insetRightPx: 0, platform: 'android' })
      const columns = inventoryColumnsOf(layout)
      return fittingColumns(layout.bodyWidthPx, inventoryCellSizeOf(layout.bodyWidthPx, columns)) !== columns
    })

    expect(wrapped).toEqual([])
  })
})
