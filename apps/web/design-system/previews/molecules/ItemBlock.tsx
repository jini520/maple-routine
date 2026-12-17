import { inventoryItemIconOf, inventoryItemNameOf } from '@maple-routine/core/features/inventory/item-look'

import { ItemBlock } from '../../../src/components/molecules/ItemBlock'
import type { Cards } from '../../card'
import { ADELE, DEMO_INVENTORY, DEMO_MAPLE_ID_NAMES } from '../../demo'

/** 데모 데이터가 아델의 메이플 ID · 월드 보관함에 넣어 둔 소울 에테르 */
const SOUL_ETHER = DEMO_INVENTORY[0]

export const cards = {
  ItemBlock: {
    height: 200,
    render: () => (
      <div className="flex w-[436px] flex-col gap-3">
        <ItemBlock
          icon={inventoryItemIconOf('source_of_suffering')}
          name={inventoryItemNameOf('source_of_suffering')}
          ownerLabel="캐릭터"
          owner={ADELE.name}
        />
        {SOUL_ETHER === undefined ? null : (
          <ItemBlock
            icon={inventoryItemIconOf(SOUL_ETHER.itemKey)}
            name={inventoryItemNameOf(SOUL_ETHER.itemKey)}
            right={`${SOUL_ETHER.remaining.toLocaleString('ko-KR')}개`}
            ownerLabel="메이플 ID · 월드"
            owner={`${DEMO_MAPLE_ID_NAMES[SOUL_ETHER.accountId]} · ${ADELE.world}`}
          />
        )}
      </div>
    ),
  },
} satisfies Cards
