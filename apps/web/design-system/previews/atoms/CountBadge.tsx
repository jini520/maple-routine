import { CountBadge } from '../../../src/components/atoms/CountBadge'
import type { Cards } from '../../card'

export const cards = {
  CountBadge: {
    height: 70,
    render: () => (
      <div className="flex items-center gap-3">
        <CountBadge count={2} />
        <CountBadge count={9} />
        <CountBadge count={12} />
      </div>
    ),
  },
} satisfies Cards
