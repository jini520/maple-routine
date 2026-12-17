/**
 * 넣은 아이템 수정 폼의 상태. 그 칸에 지금 남은 개수만 고친다. 앱 시트와 웹 창이 같은 하한을 쓰도록 한 자리에 둔다.
 */
import { useState } from 'react'

import { mesoValueOf } from '../../lib/meso-input/meso-pad'
import type { InventoryItemCell } from './sale-form'

/**
 * 고칠 수 있는 가장 적은 개수. 0 개로 고치는 것은 삭제이고, 삭제는 메뉴의 `삭제` 가 확인을 묻고 한다. 구매로 보관한 몫은 그 구매 기록이
 * 정해서 수정으로는 아직 남은 그 몫 아래로 내리지 못한다.
 */
export function inventoryEditFloorOf(item: InventoryItemCell['item']): number {
  return Math.max(1, item.purchased - item.used)
}

/** @example const form = useInventoryEditForm(cell) */
export function useInventoryEditForm(cell: InventoryItemCell) {
  const [quantityText, setQuantityText] = useState(String(cell.count))
  const remaining = mesoValueOf(quantityText)
  const floor = inventoryEditFloorOf(cell.item)
  return {
    quantityText,
    setQuantityText,
    /** 고친 남은 개수 */
    remaining,
    floor,
    canSave: remaining >= floor && remaining !== cell.count,
  }
}
