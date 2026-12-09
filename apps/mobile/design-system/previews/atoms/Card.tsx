import type { Cards } from '../../card'
import { Card } from '../../parts/atoms/Card'

export const cards: Cards = {
  Card: {
    height: 140,
    render: () => <Card className="h-24 w-80" />,
  },
}
