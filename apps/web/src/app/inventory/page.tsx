import type { Metadata } from 'next'

import { menuTitle } from '../../navigation/menu'
import { pageMetadata } from '../../navigation/seo'
import { InventoryPageSlot } from './inventory-page-slot'

export const metadata: Metadata = pageMetadata('/inventory', menuTitle('/inventory'))

/** 인벤토리. 폭 1024 미만의 페이지다. 본문은 셸의 `InventoryHost` 가 이 자리에 그리고, 넓은 폭은 보스 수입으로 옮겨 창을 연다 */
export default function InventoryPage() {
  return <InventoryPageSlot />
}
