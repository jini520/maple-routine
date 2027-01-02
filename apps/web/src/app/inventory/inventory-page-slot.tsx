'use client'

import { useInventoryWindowStore } from '../../features/inventory/window-store'

/**
 * 인벤토리 페이지의 본문이 설 칸. 그리는 것은 셸의 `InventoryHost` 다. 셸이 떠 있는 창과 페이지를 함께 들어, 폭이 바뀌어 창과 페이지가 서로
 * 바뀌어도 고른 탭과 위에 연 창이 남는다.
 *
 * @example <InventoryPageSlot />
 */
export function InventoryPageSlot() {
  const setPageSlot = useInventoryWindowStore((state) => state.setPageSlot)
  return <div ref={setPageSlot} className="flex flex-1 flex-col" />
}
