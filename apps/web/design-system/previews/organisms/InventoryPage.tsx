import { buildInventoryCells } from '@maple-routine/core/features/inventory/cells'

import { FrameScope } from '../../../src/frame/use-frame'
import { InventoryPage } from '../../../src/components/organisms/InventoryPage'
import type { Cards } from '../../card'
import { ADELE, DEMO_INVENTORY } from '../../demo'

const noop = () => undefined

const FACES = { [ADELE.ocid]: { name: ADELE.name, imageUrl: ADELE.imageUrl, unavailable: false } }

export const cards = {
  InventoryPage: {
    height: 620,
    width: 390,
    render: () => (
      <div data-frame="phone" className="w-[390px] bg-bg py-4">
        <FrameScope value="phone">
          <InventoryPage
            cells={buildInventoryCells({ pendingDrops: [], hunts: [], items: DEMO_INVENTORY, faceOf: () => ADELE.ocid, dropFaceOf: (ocid) => ocid })}
            faces={FACES}
            tab="all"
            onSelectTab={noop}
            menuCellKey={null}
            onPressCell={noop}
            onAdd={noop}
            onFaq={noop}
            onBack={noop}
          />
        </FrameScope>
      </div>
    ),
  },
} satisfies Cards
