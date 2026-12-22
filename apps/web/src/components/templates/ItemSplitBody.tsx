import { TOOL_CARDS } from '@maple-routine/core/constants/tool-cards'
import type { ItemSplit } from '@maple-routine/core/features/item-split/use-item-split'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'

import { ItemSplitFeeCard, ItemSplitResultCard, ItemSplitSaleCard, ItemSplitShareCard } from '../organisms/ItemSplitCards'
import { PageTitleRow } from '../organisms/PageTitleRow'

/**
 * 판매 분배금 계산기의 본문. 제목 줄 아래 반씩 두 열이고, 왼쪽에 입력 카드 셋을 쌓고 오른쪽에 정산 금액 카드를 둔다. 폭이 넓어 입력을
 * 바꾸면서 결과를 옆에서 본다. 중간 폭도 한 열이 378 이라 같다.
 *
 * 좁은 폭은 한 열이고 앱 화면처럼 판매가 · 분배 방식 · 경매장 수수료 · 정산 금액 차례다.
 *
 * @example <ItemSplitBody faq={useFaqSheet('utility-item-split')} split={useItemSplit()} onCopy={(transfer) => void copyTransfer(transfer)} />
 */
export function ItemSplitBody({
  faq,
  split,
  onCopy,
}: {
  readonly faq: FaqSheetContent | null
  readonly split: ItemSplit
  /** 정산 금액 옆 복사 아이콘 */
  readonly onCopy: (transfer: number) => void
}) {
  return (
    <div className="flex flex-col gap-4 phone:px-4">
      <PageTitleRow title={TOOL_CARDS.itemSplit.name} faq={faq} />
      <div className="grid grid-cols-2 items-start gap-4 phone:grid-cols-1">
        <div className="flex flex-col gap-4">
          <ItemSplitSaleCard split={split} />
          <ItemSplitShareCard split={split} />
          <ItemSplitFeeCard split={split} />
        </div>
        <ItemSplitResultCard salePriceMeso={split.salePriceMeso} transfer={split.transfer} onCopy={onCopy} />
      </div>
    </div>
  )
}
