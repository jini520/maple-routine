import { buildInventoryCells } from '@maple-routine/core/features/inventory/cells'

import { InventoryWindow } from '../../../src/components/organisms/InventoryWindow'
import type { Cards } from '../../card'
import { ADELE, DEMO_INVENTORY } from '../../demo'

const noop = () => undefined

const FACES = { [ADELE.ocid]: { name: ADELE.name, imageUrl: ADELE.imageUrl, unavailable: false } }

export const cards = {
  InventoryWindow: {
    height: 520,
    render: () => {
      const cells = buildInventoryCells({ pendingDrops: [], hunts: [], items: DEMO_INVENTORY, faceOf: () => ADELE.ocid, dropFaceOf: (ocid) => ocid })
      const common = {
        cells,
        faces: FACES,
        tab: 'all',
        onSelectTab: noop,
        onCollapse: noop,
        onMove: noop,
        menuCellKey: null,
        onPressCell: noop,
        onAdd: noop,
        onFaq: noop,
        onClose: noop,
      } as const
      return (
        <>
          <InventoryWindow {...common} collapsed={false} position={{ x: 16, y: 16 }} />
          <InventoryWindow {...common} collapsed position={{ x: 344, y: 16 }} />
        </>
      )
    },
  },
} satisfies Cards
