import type { Cards } from '../../card'
import { View } from '../../native'
import { NexonLoginButton } from '../../parts/molecules/NexonLoginButton'

export const cards: Cards = {
  NexonLoginButton: {
    height: 100,
    render: () => (
      <View style={{ width: 320 }}>
        <NexonLoginButton onPress={() => undefined} />
      </View>
    ),
  },
}
