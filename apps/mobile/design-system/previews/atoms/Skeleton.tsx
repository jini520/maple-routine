import type { Cards } from '../../card'
import { Skeleton } from '../../parts/atoms/Skeleton'

export const cards: Cards = {
  Skeleton: {
    height: 80,
    render: () => <Skeleton className="h-4 w-40" />,
  },
}
