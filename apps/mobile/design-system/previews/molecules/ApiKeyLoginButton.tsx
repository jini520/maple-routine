import type { Cards } from '../../card'
import { View } from '../../native'
import { ApiKeyLoginButton } from '../../parts/molecules/ApiKeyLoginButton'

export const cards: Cards = {
  ApiKeyLoginButton: {
    height: 100,
    render: () => (
      <View style={{ width: 320 }}>
        <ApiKeyLoginButton onPress={() => undefined} />
      </View>
    ),
  },
}
