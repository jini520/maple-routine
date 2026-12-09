import type { Cards } from '../../card'
import { HeaderButton } from '../../parts/atoms/HeaderButton'

export const cards: Cards = {
  HeaderButton: {
    height: 100,
    render: () => (
      <div className="flex flex-row gap-4 p-2">
        <HeaderButton symbol="back" label="뒤로" onPress={() => undefined} />
        <HeaderButton symbol="settings" label="설정" onPress={() => undefined} />
      </div>
    ),
  },
}
