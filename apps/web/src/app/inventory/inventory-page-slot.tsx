'use client'

import type { ReactNode } from 'react'

import { useInventoryWindowStore } from '../../features/inventory/window-store'
import { useFrame } from '../../frame/use-frame'

/**
 * 페이지의 본문 자리. 좁은 폭에서 인벤토리를 여는 동안 본문을 가리고 그 자리에 인벤토리 페이지가 설 칸을 둔다. 그리는 것은 셸의
 * `InventoryHost` 다.
 *
 * 본문은 떼지 않고 가린다. 떼면 넣던 글자 · 고른 날 · 필터가 처음 값으로 돌아간다. 본문에 떠 있는 것(가계부의 ＋ · 바닥 고정 버튼)도 함께
 * 가려진다.
 *
 * @example <PageFrame …><InventoryPageSlot>{children}</InventoryPageSlot></PageFrame>
 */
export function InventoryPageSlot({ children }: { readonly children: ReactNode }) {
  const open = useInventoryWindowStore((state) => state.open)
  const setPageSlot = useInventoryWindowStore((state) => state.setPageSlot)
  const covered = useFrame() === 'phone' && open
  return (
    <>
      <div data-page-covered={covered ? '' : undefined} className={covered ? 'hidden' : 'contents'}>{children}</div>
      {covered ? <div ref={setPageSlot} className="flex flex-1 flex-col" /> : null}
    </>
  )
}
