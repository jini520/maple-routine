import type { Cards } from '../../card'
import { AnimatedNumber } from '../../parts/atoms/AnimatedNumber'
import { Text } from '../../parts/atoms/Text'

export const cards: Cards = {
  AnimatedNumber: {
    height: 80,
    render: () => (
      <Text className="text-base font-bold tabular-nums text-text">
        <AnimatedNumber identity="card" value={1234567} />
      </Text>
    ),
  },
}
