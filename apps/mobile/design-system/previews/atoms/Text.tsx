import type { Cards } from '../../card'
import { Text } from '../../parts/atoms/Text'

export const cards: Cards = {
  Text: {
    height: 80,
    render: () => <Text className="text-sm text-text">글자</Text>,
  },
}
