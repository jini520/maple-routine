import type { InventoryCell } from '@maple-routine/core/features/inventory/cells'
import { catalogKindOf } from '@maple-routine/core/features/inventory/catalog'
import type { InventoryFace } from '@maple-routine/core/features/inventory/load'
import { SOL_ERDA_FRAGMENT_ITEM_KEY } from '@maple-routine/core/storage/inventory'

import { InventoryCellButton, InventoryEmptyCell } from '../../../src/components/molecules/InventoryCell'
import type { Cards } from '../../card'
import { ADELE, DEMO_MAPLE_ID, KANG_EUNHO, type DemoCharacter } from '../../demo'

const noop = () => undefined
const GRID_CLASS = 'grid grid-cols-[repeat(5,52px)] content-start gap-[5px] rounded-xl bg-panel p-2'

/** 넣은 아이템 한 줄의 칸. 개수 1 의 줄이다 */
function itemCell(itemKey: string, owner: DemoCharacter, ringLevel: number | null): InventoryCell {
  const itemKindKey = catalogKindOf(itemKey) ?? 'etc'
  return {
    kind: 'item',
    item: { id: itemKey, accountId: DEMO_MAPLE_ID, worldKey: owner.worldKey ?? '', itemKey, itemKindKey, quantity: 1, used: 0, purchased: 0, remaining: 1, ringLevel },
    itemKey,
    itemKindKey,
    count: 1,
    ringLevel,
    faceOcid: owner.ocid,
    tag: null,
  }
}

function faceOf(owner: DemoCharacter): InventoryFace {
  return { name: owner.name, imageUrl: owner.imageUrl, unavailable: false }
}

/** 주계정 · 스카니아의 사냥 조각 칸. 얼굴은 그 메이플 ID · 월드의 대표 캐릭터다 */
const HUNT_CELL: InventoryCell = {
  kind: 'hunt',
  owner: { key: `account:${DEMO_MAPLE_ID}:scania`, faceOcid: ADELE.ocid, ocids: [ADELE.ocid], untracked: [] },
  itemKey: SOL_ERDA_FRAGMENT_ITEM_KEY,
  itemKindKey: 'etc',
  count: 120,
  ringLevel: null,
  faceOcid: ADELE.ocid,
  tag: '사냥',
}

export const cards = {
  InventoryCellButton: {
    height: 100,
    render: () => (
      <div className={`${GRID_CLASS} w-fit`}>
        <InventoryCellButton cell={itemCell('oath_of_death', ADELE, null)} face={faceOf(ADELE)} expanded={false} onPress={noop} />
        <InventoryCellButton cell={itemCell('restraint_ring', KANG_EUNHO, 4)} face={faceOf(KANG_EUNHO)} expanded={false} onPress={noop} />
        <InventoryCellButton cell={itemCell('soul_ether_4', ADELE, null)} face={faceOf(ADELE)} expanded onPress={noop} />
        <InventoryCellButton cell={HUNT_CELL} face={faceOf(ADELE)} expanded={false} onPress={noop} />
        <InventoryEmptyCell />
      </div>
    ),
  },
  InventoryEmptyCell: {
    height: 100,
    render: () => (
      <div className={`${GRID_CLASS} w-fit`}>
        {Array.from({ length: 5 }, (_unused, index) => (
          <InventoryEmptyCell key={index} />
        ))}
      </div>
    ),
  },
} satisfies Cards
