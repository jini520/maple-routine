import type { Cards } from '../../card'
import { Switch } from '../../parts/atoms/Switch'

const SIZES = ['md', 'sm'] as const

export const cards: Cards = {
  Switch: {
    height: 80,
    render: () => (
      <div className="flex flex-row items-center gap-4">
        {SIZES.flatMap((size) =>
          [false, true].map((on) => <Switch key={`${size}${on}`} size={size} on={on} label="알림 받기" onToggle={() => undefined} />),
        )}
      </div>
    ),
  },
}
