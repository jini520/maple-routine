import type { Cards } from '../../card'
import { BackButton } from '../../parts/molecules/BackButton'

export const cards: Cards = {
  BackButton: {
    height: 100,
    render: () => (
      <div className="flex flex-row p-2">
        <BackButton onPress={() => undefined} />
      </div>
    ),
  },
}
