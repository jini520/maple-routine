/**
 * @jest-environment jsdom
 */
// 인벤토리 판이 폭마다 몇 칸으로 서는지. 칸의 글자와 창의 모양은 `inventory.test.tsx` 가 본다.
import type { InventoryCell } from '@maple-routine/core/features/inventory/cells'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'
import { InventoryBoard } from '../InventoryBoard'

const noop = () => {}
const CELLS = Array.from(
  { length: 70 },
  (_unused, index): InventoryCell => ({
    kind: 'item',
    item: { id: `item-${index}`, accountId: 'maple-a', worldKey: 'scania', itemKey: 'soul_ether_1', itemKindKey: 'consumable', quantity: 5, used: 0, purchased: 0, remaining: 5, ringLevel: null },
    itemKey: 'soul_ether_1',
    itemKindKey: 'consumable',
    count: 5,
    ringLevel: null,
    faceOcid: 'ocid-a',
    tag: null,
  }),
)

describe('판의 칸 수', () => {
  let host: HTMLDivElement
  let root: Root

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
      observe() {}
      disconnect() {}
    }
    host = document.body.appendChild(document.createElement('div'))
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    jest.restoreAllMocks()
  })

  /** 그 폭의 판에서 한 줄의 칸 수와 자리 수 */
  function boardAt(frame: FrameKind, width: number, cells: readonly InventoryCell[]): { columns: string; places: number } {
    jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width)
    act(() =>
      root.render(
        // 폭은 붙을 때 재므로 폭마다 새로 붙인다.
        <FrameScope key={`${frame}-${width}-${cells.length}`} value={frame}>
          <InventoryBoard cells={cells} faces={{}} tab="all" onSelectTab={noop} menuCellKey={null} onPressCell={noop} />
        </FrameScope>,
      ),
    )
    const board = host.querySelector<HTMLElement>('ul[aria-label="칸"]')!
    return { columns: board.style.gridTemplateColumns, places: board.children.length }
  }
  const columnsOf = (count: number) => `repeat(${count}, minmax(0, 1fr))`

  // 다섯 칸을 그대로 늘리면 폭 820 에서 칸 하나가 146 이 되어 40 그림 둘레가 빈다.
  it('중간 폭은 칸이 64 보다 작아지지 않는 가장 많은 수로 놓고, 여섯 줄까지 빈 칸으로 채운다', () => {
    // 창 폭 600 · 820 · 1023 에서 양옆 여백 24 를 뺀 폭
    expect([552, 772, 975].map((width) => boardAt('mid', width, []))).toEqual([
      { columns: columnsOf(7), places: 42 },
      { columns: columnsOf(11), places: 66 },
      { columns: columnsOf(13), places: 78 },
    ])
    expect(boardAt('mid', 772, CELLS).places).toBe(77)
  })

  it('좁은 폭의 페이지와 넓은 폭의 창은 폭과 상관없이 다섯이다', () => {
    expect(boardAt('phone', 358, []).columns).toBe(columnsOf(5))
    expect(boardAt('wide', 280, []).columns).toBe(columnsOf(5))
  })
})
