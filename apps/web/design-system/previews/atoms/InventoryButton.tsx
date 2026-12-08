import { InventoryButton } from '../../../src/components/atoms/InventoryButton'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  InventoryButton: {
    height: 90,
    render: () => (
      <div className="flex items-center gap-4">
        <InventoryButton open={false} onPress={noop} />
        <InventoryButton open onPress={noop} />
      </div>
    ),
  },
} satisfies Cards
