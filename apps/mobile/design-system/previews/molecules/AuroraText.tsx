import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'

import type { Cards } from '../../card'
import { DEMO_DROP_PRICES } from '../../demo'
import { View } from '../../native'
import { AuroraText } from '../../parts/molecules/AuroraText'

export const cards: Cards = {
  AuroraText: {
    height: 80,
    render: () => (
      <View className="flex-row items-center gap-4">
        <AuroraText className="text-sm font-bold">+2</AuroraText>
        <AuroraText className="text-2xl font-bold">{formatMesoUnits(DEMO_DROP_PRICES.oath_of_death)}</AuroraText>
      </View>
    ),
  },
}
