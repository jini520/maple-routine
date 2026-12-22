import { buildInventoryCells } from '@maple-routine/core/features/inventory/cells'
import type { InventoryOwner } from '@maple-routine/core/features/inventory/load'
import type { InventoryItemCell } from '@maple-routine/core/features/inventory/sale-form'
import { mapleIdNameOf } from '@maple-routine/core/lib/maple-id-name'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'

import {
  HuntSaleModal,
  InventoryAddModal,
  InventoryDeleteConfirm,
  InventoryEditModal,
  InventorySaleModal,
} from '../../../src/components/organisms/InventoryModals'
import type { Cards } from '../../card'
import { ADELE, DEMO_CHARACTERS, DEMO_INVENTORY, DEMO_MAPLE_ID, DEMO_MAPLE_ID_NAMES } from '../../demo'

const noop = () => undefined
const saved = () => Promise.resolve()
const unread = () => Promise.resolve(null)

const SOUL_ETHER = DEMO_INVENTORY[0]

const OWNER = `${mapleIdNameOf(SOUL_ETHER.accountId, DEMO_MAPLE_ID_NAMES)} · ${worldNameOf(SOUL_ETHER.worldKey, SOUL_ETHER.worldKey)}`

/** 넣기 창의 메이플 ID · 월드 보기. 데모 아이템을 넣은 보관함 하나다 */
const OWNERS: readonly InventoryOwner[] = [
  {
    accountId: SOUL_ETHER.accountId,
    worldKey: SOUL_ETHER.worldKey,
    mapleIdName: mapleIdNameOf(SOUL_ETHER.accountId, DEMO_MAPLE_ID_NAMES),
    characterName: ADELE.name,
    label: OWNER,
  },
]

function soulEtherCell(): InventoryItemCell {
  const cells = buildInventoryCells({ pendingDrops: [], hunts: [], items: [SOUL_ETHER], faceOf: () => ADELE.ocid, dropFaceOf: (ocid) => ocid })
  const cell = cells.find((each): each is InventoryItemCell => each.kind === 'item')
  if (cell === undefined) throw new Error('데모 아이템 칸이 없다')
  return cell
}

export const cards = {
  InventorySaleModal: {
    height: 620,
    render: () => <InventorySaleModal cell={soulEtherCell()} owner={OWNER} onSave={saved} onClose={noop} />,
  },
  InventoryEditModal: {
    height: 400,
    render: () => <InventoryEditModal cell={soulEtherCell()} owner={OWNER} onSave={saved} onClose={noop} />,
  },
  InventoryAddModal: {
    height: 380,
    render: () => <InventoryAddModal owners={OWNERS} onSave={saved} onClose={noop} />,
  },
  InventoryDeleteConfirm: {
    height: 360,
    render: () => <InventoryDeleteConfirm cell={soulEtherCell()} owner={OWNER} onDelete={noop} onClose={noop} />,
  },
  HuntSaleModal: {
    height: 860,
    render: () => (
      <HuntSaleModal
        itemKey="sol_erda_fragment"
        // 인벤토리는 누른 칸의 메이플 ID · 월드 캐릭터만 넘긴다.
        characters={DEMO_CHARACTERS.filter((each) => each.mapleId === DEMO_MAPLE_ID && each.worldKey === 'scania')}
        dataStartDate={null}
        loadFragmentStorage={unread}
        loadHuntCoreStorage={unread}
        onSave={saved}
        onSaveMany={saved}
        onClose={noop}
      />
    ),
  },
} satisfies Cards
