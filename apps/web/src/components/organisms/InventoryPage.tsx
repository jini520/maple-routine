'use client'

import { Plus } from 'lucide-react'

import { FLOATING_BUTTON_ICON, FloatingButton } from '../atoms/FloatingButton'
import { InventoryBoard, type InventoryBoardProps } from './InventoryBoard'
import { PageTitleRow } from './PageTitleRow'

/**
 * 폭 1024 미만의 인벤토리 페이지. 제목 줄 아래에 종류 탭과 판이 본문 폭으로 서고, 떠 있는 ＋ 가 넣기 창을 바로 연다. 할 일이 하나뿐이라
 * 메뉴를 펴지 않는다. 떠 있는 창(`InventoryWindow`)의 접기 · 끌기는 없다.
 *
 * @example <InventoryPage cells={cells} faces={faces} tab={tab} … onAdd={openAdd} />
 */
export function InventoryPage({
  onAdd,
  onFaq,
  ...board
}: InventoryBoardProps & {
  readonly onAdd: () => void
  /** FAQ 를 연다. FAQ 가 없으면 물음표가 없다 */
  readonly onFaq?: () => void
}) {
  return (
    <div className="flex flex-col gap-4 phone:px-4">
      <PageTitleRow title="인벤토리" faq={null} onFaq={onFaq} />
      <InventoryBoard {...board} />
      {board.placeholder === undefined ? (
        <FloatingButton label="아이템 넣기" onClick={onAdd}>
          <Plus {...FLOATING_BUTTON_ICON} />
        </FloatingButton>
      ) : null}
    </div>
  )
}
