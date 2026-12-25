import { buildInventoryCells } from '@maple-routine/core/features/inventory/cells'

import { InventoryAddButton, InventoryBoard } from '../../../src/components/organisms/InventoryBoard'
import type { Cards } from '../../card'
import { ADELE, DEMO_INVENTORY } from '../../demo'

const noop = () => undefined

const FACES = { [ADELE.ocid]: { name: ADELE.name, imageUrl: ADELE.imageUrl, unavailable: false } }

export const cards = {
  InventoryBoard: {
    height: 420,
    render: () => (
      <div className="w-[296px]">
        <InventoryBoard
          cells={buildInventoryCells({ pendingDrops: [], hunts: [], items: DEMO_INVENTORY, faceOf: () => ADELE.ocid, dropFaceOf: (ocid) => ocid })}
          faces={FACES}
          tab="all"
          onSelectTab={noop}
          menuCellKey={null}
          onPressCell={noop}
        />
      </div>
    ),
  },
  InventoryAddButton: {
    height: 60,
    render: () => (
      <div className="flex">
        <InventoryAddButton onPress={noop} />
      </div>
    ),
  },
} satisfies Cards
