import type { Cards } from '../../card'
import { View } from '../../native'
import { DataFreshness } from '../../parts/molecules/DataFreshness'

export const cards: Cards = {
  DataFreshness: {
    height: 80,
    render: () => (
      <View className="gap-2">
        <DataFreshness fetchedAt="2026-12-09T12:34:56" />
        <DataFreshness fetchedAt={null} label="11/14 기준" />
      </View>
    ),
  },
}
