import { ToolCard } from '../../../src/components/molecules/ToolCard'
import type { Cards } from '../../card'

export const cards = {
  ToolCard: {
    height: 210,
    width: 1200,
    render: () => (
      <div className="grid grid-cols-3 gap-4">
        <ToolCard id="maspi" />
        <ToolCard id="itemSplit" />
        <ToolCard id="bossProfit" />
      </div>
    ),
  },
} satisfies Cards
