import type { Cards } from '../../card'
import { View } from '../../native'
import { UnavailableBadge } from '../../parts/molecules/UnavailableBadge'

export const cards: Cards = {
  UnavailableBadge: {
    height: 80,
    render: () => (
      <View className="flex-row items-center gap-3">
        <UnavailableBadge label="조회 불가" />
        <UnavailableBadge label="조회 불가" onPress={() => undefined} />
      </View>
    ),
  },
}
