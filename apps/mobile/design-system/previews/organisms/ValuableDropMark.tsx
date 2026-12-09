import { findDropItem } from '@maple-routine/core/lib/drop/drop-items'
import type { RecordedDrop } from '@maple-routine/core/types/drops'

import type { Cards } from '../../card'
import { DEMO_DROP_PRICES } from '../../demo'
import { ValuableDropMark } from '../../parts/organisms/ValuableDropMark'

/** 데모 가격표의 앞 다섯 아이템을 판 기록. 셋은 그림으로, 나머지 둘은 `+2` 로 보인다(Figma 와 같다) */
function demoDrops(): RecordedDrop[] {
  return Object.entries(DEMO_DROP_PRICES)
    .slice(0, 5)
    .map(([itemKey, priceMeso]) => {
      const item = findDropItem(itemKey)
      return {
        dropRecordId: null,
        category: item?.isEquipment === true ? 'equipment' : 'consumable',
        itemKey,
        itemName: item?.name ?? itemKey,
        quantity: 1,
        priceState: 'entered',
        priceMeso,
      }
    })
}

export const cards: Cards = {
  ValuableDropMark: {
    height: 80,
    render: () => (
      <div className="flex flex-row p-4">
        <ValuableDropMark drops={demoDrops()} label="고가 드롭" />
      </div>
    ),
  },
}
