import { buildInventoryCells, type InventoryCell } from '@maple-routine/core/features/inventory/cells'
import { useLayoutEffect, useRef, useState } from 'react'

import { InventoryCellButton, cellMenuAnchorOf } from '../../../src/components/molecules/InventoryCell'
import { InventoryCellMenu } from '../../../src/components/organisms/InventoryCellMenu'
import type { Cards } from '../../card'
import { ADELE, DEMO_INVENTORY } from '../../demo'

const noop = () => undefined

const CELL: InventoryCell = buildInventoryCells({ pendingDrops: [], hunts: [], items: [DEMO_INVENTORY[0]], faceOf: () => ADELE.ocid, dropFaceOf: (ocid) => ocid })[0]

/** 넣은 아이템 칸을 그린 뒤 그 자리를 재어 열어 둔 메뉴 */
function OpenMenu() {
  const anchor = useRef<HTMLDivElement>(null)
  const [rect, setRect] = useState<ReturnType<typeof cellMenuAnchorOf> | null>(null)
  useLayoutEffect(() => {
    const cell = anchor.current?.querySelector('button')
    setRect(cell === null || cell === undefined ? null : cellMenuAnchorOf(cell))
  }, [])
  return (
    <div className="flex w-[200px] justify-center rounded-[24px] bg-panel p-3">
      <div ref={anchor}>
        <InventoryCellButton cell={CELL} face={{ name: ADELE.name, imageUrl: ADELE.imageUrl, unavailable: false }} expanded onPress={noop} />
      </div>
      {rect === null ? null : <InventoryCellMenu cell={CELL} anchor={anchor} anchorRect={rect} onChoose={noop} onClose={noop} />}
    </div>
  )
}

export const cards = {
  InventoryCellMenu: {
    height: 200,
    render: () => <OpenMenu />,
  },
} satisfies Cards
