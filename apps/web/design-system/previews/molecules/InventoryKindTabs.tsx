import { INVENTORY_TABS } from '@maple-routine/core/features/inventory/cells'

import { InventoryKindTabs } from '../../../src/components/molecules/InventoryKindTabs'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  InventoryKindTabs: {
    height: 110,
    render: () => (
      <div className="flex gap-6">
        {INVENTORY_TABS.slice(0, 2).map((tab) => (
          <div key={tab} className="flex w-[296px] flex-col">
            <InventoryKindTabs selected={tab} onSelect={noop} />
            <div className="h-12 rounded-b-xl bg-panel" />
          </div>
        ))}
      </div>
    ),
  },
} satisfies Cards
