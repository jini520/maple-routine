import type { Cards } from '../../card'
import { DEMO_DROP_PRICES } from '../../demo'
import { View } from '../../native'
import { AmountFigure } from '../../parts/molecules/AmountFigure'

export const cards: Cards = {
  AmountFigure: {
    height: 170,
    render: () => (
      <View className="gap-3" style={{ width: 320 }}>
        <AmountFigure testID="amount" value={DEMO_DROP_PRICES.oath_of_death} unit="메소" />
        <AmountFigure testID="amount-approximate" value={DEMO_DROP_PRICES.whisper_of_origin} unit="메소" approximate />
        <AmountFigure testID="amount-zero" value={0} unit="메소" />
      </View>
    ),
  },
}
