'use client'

import { InventoryAddButton, InventoryBoard, type InventoryBoardProps } from './InventoryBoard'
import { PageTitleRow } from './PageTitleRow'

/**
 * 좁은 폭의 인벤토리 페이지. 보던 페이지의 본문 자리에 서고, 제목 줄 아래에 종류 탭과 다섯 칸 판이 화면 폭으로 선다. 떠 있는 창
 * (`InventoryWindow`)의 접기 · 끌기는 없다. 폭 312 의 창은 폰 화면을 거의 다 덮어 옮길 곳이 없다.
 *
 * @example <InventoryPage cells={cells} faces={faces} tab={tab} … onAdd={openAdd} onBack={close} />
 */
export function InventoryPage({
  onAdd,
  onFaq,
  onBack,
  ...board
}: InventoryBoardProps & {
  readonly onAdd: () => void
  /** FAQ 를 연다. FAQ 가 없으면 물음표가 없다 */
  readonly onFaq?: () => void
  readonly onBack: () => void
}) {
  return (
    <div className="flex flex-col gap-4 px-4">
      <PageTitleRow title="인벤토리" faq={null} onFaq={onFaq} onBack={onBack}>
        {board.placeholder === undefined ? <InventoryAddButton onPress={onAdd} /> : null}
      </PageTitleRow>
      <InventoryBoard {...board} />
    </div>
  )
}
